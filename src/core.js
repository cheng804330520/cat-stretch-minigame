// PichattoCore: 零 DOM 依赖纯逻辑核心层（v1.3 含滑溜冰面、猫爪开关门、小鱼干经济与猫窝家具存档）
const { MILESTONES } = require('./quotes');
const { getBoardBreedIndex } = require('./renderer');

class PichattoCore {
  constructor(platform, audio, hooks) {
    this.platform = platform;
    this.audio = audio;
    this.hooks = hooks || {};
    this.level = null;
    this.levelIdx = 0;
    this.mode = 'main';
    this.dailyDate = '';
    this.paths = [];
    this.lockedNodes = new Set();
    this.history = [];
    this.activeNode = -1;
    this.isDragging = false;
    this.dragSnapshot = null;
    this.dragChanged = false;
    this.portalHoldCell = null;
    this.retractCount = 0;
    this.freeHintsLeft = 3;
    this.highlightedHintNode = -1;
    this.deadIslandCells = new Set();
    this.deadIslandUntil = 0;
    this.won = false;
    this.hasMovedInLevel = false;
    this.lastErrorTime = 0;
    this.errorNodeIdx = -1;
    this.errorUntil = 0;
    this.lastEarnedFish = 0;

    // 持久化进度
    this.clearedLevels = new Set(platform.getStorage('cat_stretch_cleared', []));
    this.levelStars = platform.getStorage('cat_stretch_stars', {});
    this.unlockedBreeds = new Set(platform.getStorage('cat_stretch_breeds', [0, 1, 2]));
    this.dailyStats = platform.getStorage('cat_stretch_daily', { streak: 0, lastDate: '' });
    this.dailyDates = new Set(platform.getStorage('cat_stretch_daily_dates', []));

    // 小鱼干经济与猫窝装扮存档（初始送 15 条小鱼干，过 1 关即可买第一件地毯）
    const savedFish = platform.getStorage('cat_stretch_fish', 15);
    this.fishCoins = typeof savedFish === 'number' ? savedFish : 15;
    this.ownedDecor = new Set(platform.getStorage('cat_stretch_owned_decor', []));
    this.placedDecor = new Set(platform.getStorage('cat_stretch_placed_decor', []));

    this._syncMilestoneBreeds();
  }

  _syncMilestoneBreeds() {
    const cleared = this.clearedLevels.size;
    let changed = false;
    MILESTONES.forEach(m => {
      if (cleared >= m.count && !this.unlockedBreeds.has(m.breedIdx)) {
        this.unlockedBreeds.add(m.breedIdx);
        changed = true;
      }
    });
    if (changed) {
      this.platform.setStorage('cat_stretch_breeds', [...this.unlockedBreeds]);
    }
  }

  // 修复：只指向真正尚未解锁的下一只新猫
  getNextMilestone() {
    const cleared = this.clearedLevels.size;
    for (let i = 0; i < MILESTONES.length; i++) {
      const m = MILESTONES[i];
      if (!this.unlockedBreeds.has(m.breedIdx)) {
        const prevCount = i > 0 ? MILESTONES[i - 1].count : 0;
        const span = Math.max(1, m.count - prevCount);
        const pct = Math.max(0, Math.min(1, (cleared - prevCount) / span));
        return {
          done: false,
          target: m.count,
          current: cleared,
          remaining: Math.max(1, m.count - cleared),
          breedIdx: m.breedIdx,
          label: m.label,
          pct
        };
      }
    }
    return { done: true, target: MILESTONES[MILESTONES.length - 1].count, current: cleared, remaining: 0, breedIdx: 9, label: '全部猫咪', pct: 1 };
  }

  buyOrToggleDecor(id, cost) {
    if (this.ownedDecor.has(id)) {
      if (this.placedDecor.has(id)) this.placedDecor.delete(id);
      else this.placedDecor.add(id);
      this.platform.setStorage('cat_stretch_placed_decor', [...this.placedDecor]);
      if (this.audio) this.audio.playClick();
      return { ok: true, action: this.placedDecor.has(id) ? 'placed' : 'removed' };
    }
    if (this.fishCoins < cost) {
      if (this.audio) this.audio.playBump();
      return { ok: false, need: cost - this.fishCoins };
    }
    this.fishCoins -= cost;
    this.ownedDecor.add(id);
    this.placedDecor.add(id);
    this.platform.setStorage('cat_stretch_fish', this.fishCoins);
    this.platform.setStorage('cat_stretch_owned_decor', [...this.ownedDecor]);
    this.platform.setStorage('cat_stretch_placed_decor', [...this.placedDecor]);
    if (this.audio) this.audio.playBuy();
    this.platform.reportEvent('buy_decor', { id, cost });
    return { ok: true, action: 'bought' };
  }

  getLeadBreedIdx() {
    if (!this.level || !this.level.nodes || !this.level.nodes.length) return 0;
    const n = this.level.nodes[0];
    return getBoardBreedIndex(0, this.level.breedOffset || 0, n.straight);
  }

  loadLevel(lvlObj, idx = 0, mode = 'main', dailyDate = '') {
    this.level = lvlObj;
    this.levelIdx = idx;
    this.mode = mode;
    this.dailyDate = dailyDate;
    this.paths = lvlObj.nodes.map(n => [[n.r, n.c]]);
    this.lockedNodes = new Set();
    this.history = [];
    this.activeNode = -1;
    this.isDragging = false;
    this.dragSnapshot = null;
    this.dragChanged = false;
    this.portalHoldCell = null;
    this.retractCount = 0;
    this.highlightedHintNode = -1;
    this.deadIslandCells.clear();
    this.deadIslandUntil = 0;
    this.won = false;
    this.hasMovedInLevel = false;
    this.errorNodeIdx = -1;
    this.errorUntil = 0;
    this.lastEarnedFish = 0;
    this.platform.reportEvent('level_start', { level_id: lvlObj.id, mode });
    if (this.hooks.onLevelLoaded) this.hooks.onLevelLoaded(lvlObj, idx, mode);
  }

  isLevelUnlocked(idx, devMode = false) {
    if (devMode) return true;
    if (idx < 10) return true;
    return this.clearedLevels.has(idx) || this.clearedLevels.has(idx + 1);
  }

  canGoNext(idx, totalLevels, devMode = false) {
    if (this.mode !== 'main') return true;
    if (devMode) return true;
    if (idx + 1 >= totalLevels) return false;
    return this.clearedLevels.has(this.level.id) || this.clearedLevels.has(idx + 2);
  }

  getTodayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  isTodayDailyCleared() {
    return this.dailyDates.has(this.getTodayStr());
  }

  buildDailyLevel(levels, dateStr) {
    const str = dateStr || this.getTodayStr();
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const pool = levels.filter(l => l.rows >= 6);
    const pick = pool[Math.abs(hash) % pool.length] || levels[levels.length - 1];
    return {
      ...pick,
      id: -1,
      roomTheme: 3,
      title: `每日挑战 · ${str}`,
      tag: `连胜 ${this.dailyStats.streak || 0} 天`,
      diary: '“今天的猫窝挑战格外烧脑，但还是被你稳稳拿捏啦！”'
    };
  }

  clonePaths() { return this.paths.map(p => p.map(([r, c]) => [r, c])); }
  isVoid(r, c) { return (this.level.voids || []).some(([vr, vc]) => vr === r && vc === c); }
  isWall(r, c) { return (this.level.walls || []).some(([wr, wc]) => wr === r && wc === c); }
  isIce(r, c) { return (this.level.ice || []).some(([ir, ic]) => ir === r && ic === c); }
  isBlockedCell(r, c) { return this.isVoid(r, c) || this.isWall(r, c); }
  getArrow(r, c) { return (this.level.arrows || []).find(a => a.r === r && a.c === c) || null; }

  // 猫爪开关与围栏门状态
  getSwitchAt(r, c) {
    return (this.level.switches || []).find(s => s.r === r && s.c === c) || null;
  }

  getGateSwitch(r, c) {
    return (this.level.switches || []).find(s => s.gate[0] === r && s.gate[1] === c) || null;
  }

  isSwitchPressed(sw) {
    return !!this.getOccupant(sw.r, sw.c);
  }

  isGateLocked(r, c) {
    const sw = this.getGateSwitch(r, c);
    if (!sw) return false;
    return !this.isSwitchPressed(sw);
  }

  getPortalPartner(r, c) {
    for (const pair of (this.level.portals || [])) {
      if (pair.a[0] === r && pair.a[1] === c) return pair.b;
      if (pair.b[0] === r && pair.b[1] === c) return pair.a;
    }
    return null;
  }

  isSleepyLocked(nodeIdx) {
    const node = this.level.nodes[nodeIdx];
    if (!node.sleepy) return false;
    for (let i = 0; i < this.level.nodes.length; i++) {
      if (i === nodeIdx) continue;
      const other = this.level.nodes[i];
      if (!other.mystery && this.paths[i].length !== other.target) return true;
    }
    return false;
  }

  _snapshotSleepyStates() {
    return this.level.nodes.map((n, i) => (n.sleepy ? this.isSleepyLocked(i) : false));
  }

  _checkSleepyWakes(beforeStates) {
    for (let i = 0; i < this.level.nodes.length; i++) {
      if (beforeStates[i] && !this.isSleepyLocked(i)) {
        if (this.audio) this.audio.playWake();
        if (this.hooks.onSleepyWake) this.hooks.onSleepyWake(i);
      }
    }
  }

  getOccupant(r, c) {
    for (let i = 0; i < this.paths.length; i++) {
      const p = this.paths[i];
      for (let k = 0; k < p.length; k++) {
        if (p[k][0] === r && p[k][1] === c) return { nodeIdx: i, stepIdx: k };
      }
    }
    return null;
  }

  getProgress() {
    const blocked = (this.level.walls || []).length + (this.level.voids || []).length;
    const total = this.level.rows * this.level.cols - blocked;
    const filled = this.paths.reduce((acc, p) => acc + p.length, 0);
    return { filled, total, pct: Math.round((filled / total) * 100) };
  }

  getStarCount() { return this.retractCount <= 2 ? 3 : this.retractCount <= 6 ? 2 : 1; }

  checkArrowDir(dir, dr, dc) {
    if (dir === 'R') return dr === 0 && dc === 1;
    if (dir === 'L') return dr === 0 && dc === -1;
    if (dir === 'U') return dr === -1 && dc === 0;
    if (dir === 'D') return dr === 1 && dc === 0;
    return true;
  }

  canStepTo(nodeIdx, nr, nc) {
    if (nr < 0 || nr >= this.level.rows || nc < 0 || nc >= this.level.cols) return { ok: false };
    if (this.isBlockedCell(nr, nc)) return { ok: false, bump: true };
    if (this.isGateLocked(nr, nc)) return { ok: false, bump: true, reason: 'gate' };
    if (this.isSleepyLocked(nodeIdx)) return { ok: false, bump: true };
    const node = this.level.nodes[nodeIdx];
    const path = this.paths[nodeIdx];
    if (!node.mystery && path.length >= node.target) return { ok: false, bump: true };

    const [lr, lc] = path[path.length - 1];
    const portalPartner = this.getPortalPartner(lr, lc);
    const isPortalJump = portalPartner && portalPartner[0] === nr && portalPartner[1] === nc;
    const dr = nr - lr, dc = nc - lc;
    if (!isPortalJump && Math.abs(dr) + Math.abs(dc) !== 1) return { ok: false };
    if (this.getOccupant(nr, nc)) return { ok: false, bump: true };

    if (node.straight && path.length >= 2) {
      const baseDr = path[1][0] - path[0][0], baseDc = path[1][1] - path[0][1];
      if (dr !== baseDr || dc !== baseDc) return { ok: false, bump: true };
    }
    const tipArrow = this.getArrow(lr, lc);
    if (tipArrow && !this.checkArrowDir(tipArrow.dir, dr, dc)) return { ok: false, bump: true };
    return { ok: true };
  }

  pointerDownCell(r, c) {
    if (this.won) return;
    const occ = this.getOccupant(r, c);
    if (!occ || this.lockedNodes.has(occ.nodeIdx)) return;
    if (this.isSleepyLocked(occ.nodeIdx)) {
      this.errorNodeIdx = occ.nodeIdx;
      this.errorUntil = Date.now() + 420;
      if (this.audio) this.audio.playBump();
      if (this.hooks.onBump) this.hooks.onBump(occ.nodeIdx, 'sleepy');
      return;
    }
    this.dragSnapshot = this.clonePaths();
    this.dragChanged = false;
    this.portalHoldCell = null;
    this.activeNode = occ.nodeIdx;
    this.isDragging = true;

    const path = this.paths[occ.nodeIdx];
    if (occ.stepIdx === 0 && path.length > 1) {
      this.paths[occ.nodeIdx] = [[path[0][0], path[0][1]]];
      this.dragChanged = true;
      this.retractCount += 1;
      if (this.audio) this.audio.playBack();
      if (this.hooks.onBack) this.hooks.onBack(occ.nodeIdx);
      return;
    }
    if (occ.stepIdx < path.length - 1) {
      this.paths[occ.nodeIdx] = path.slice(0, occ.stepIdx + 1);
      this.dragChanged = true;
      this.retractCount += 1;
      if (this.audio) this.audio.playBack();
      if (this.hooks.onBack) this.hooks.onBack(occ.nodeIdx);
    }
  }

  _trySingleStep(nodeIdx, nr, nc) {
    const path = this.paths[nodeIdx];
    const node = this.level.nodes[nodeIdx];
    const [prevR, prevC] = path[path.length - 1];
    const res = this.canStepTo(nodeIdx, nr, nc);
    if (!res.ok) return res;

    const sleepyBefore = this._snapshotSleepyStates();
    const swBefore = this.getSwitchAt(nr, nc) ? this.isSwitchPressed(this.getSwitchAt(nr, nc)) : true;

    path.push([nr, nc]);
    this.dragChanged = true;
    this.hasMovedInLevel = true;
    if (this.highlightedHintNode === nodeIdx) this.highlightedHintNode = -1;

    // 1. 猫爪开关检测
    const swHit = this.getSwitchAt(nr, nc);
    if (swHit && !swBefore) {
      if (this.audio) this.audio.playSwitch();
      if (this.hooks.onSwitchOpen) this.hooks.onSwitchOpen(swHit);
    }

    // 2. 猫隧道检测
    const partner = this.getPortalPartner(nr, nc);
    let jumped = false;
    if (partner && !this.getOccupant(partner[0], partner[1]) && (node.mystery || path.length < node.target)) {
      path.push([partner[0], partner[1]]);
      this.portalHoldCell = [nr, nc];
      jumped = true;
      if (this.audio) this.audio.playPortal();
      if (this.hooks.onPortalJump) this.hooks.onPortalJump(nodeIdx, partner);
    } else {
      this.portalHoldCell = null;
    }

    // 3. 滑溜冰面格：踩上冰面沿当前方向自动连续滑行直到撞障/出界/满格或离开冰面
    let slid = 0;
    const dr = nr - prevR, dc = nc - prevC;
    if (!jumped && Math.abs(dr) + Math.abs(dc) === 1 && this.isIce(nr, nc)) {
      let curR = nr, curC = nc;
      while (this.isIce(curR, curC)) {
        const nextR = curR + dr, nextC = curC + dc;
        if (!this.canStepTo(nodeIdx, nextR, nextC).ok) break;
        path.push([nextR, nextC]);
        slid += 1;
        curR = nextR;
        curC = nextC;
        const swOnIce = this.getSwitchAt(curR, curC);
        if (swOnIce && this.hooks.onSwitchOpen) {
          if (this.audio) this.audio.playSwitch();
          this.hooks.onSwitchOpen(swOnIce);
        }
      }
      if (slid > 0) {
        if (this.audio) this.audio.playIce();
        if (this.hooks.onIceSlide) this.hooks.onIceSlide(nodeIdx, slid);
      }
    }

    const tip = path[path.length - 1];
    if (!node.mystery && path.length === node.target) {
      if (this.audio) this.audio.playNodeComplete();
      if (this.hooks.onNodeComplete) this.hooks.onNodeComplete(nodeIdx, tip[0], tip[1]);
    } else if (!jumped && slid === 0 && !(swHit && !swBefore)) {
      if (this.audio) this.audio.playStep(path.length);
      if (this.hooks.onStep) this.hooks.onStep(nodeIdx, path.length);
    }

    this._checkSleepyWakes(sleepyBefore);
    if (this._checkWin()) this._triggerWin();
    return { ok: true };
  }

  pointerMoveCell(nr, nc) {
    if (!this.isDragging || this.activeNode === -1 || this.won) return;
    const nodeIdx = this.activeNode;
    const path = this.paths[nodeIdx];
    const len = path.length;
    const [lr, lc] = path[len - 1];
    if (nr === lr && nc === lc) return;

    if (this.portalHoldCell && this.portalHoldCell[0] === nr && this.portalHoldCell[1] === nc) return;
    if (this.portalHoldCell && len >= 3 && path[len - 3][0] === nr && path[len - 3][1] === nc) {
      path.pop();
      path.pop();
      this.portalHoldCell = null;
      this.dragChanged = true;
      if (this.audio) this.audio.playBack();
      if (this.hooks.onBack) this.hooks.onBack(nodeIdx);
      return;
    }

    if (len >= 2 && path[len - 2][0] === nr && path[len - 2][1] === nc) {
      const popped = path.pop();
      const nt = path[path.length - 1];
      const pp = this.getPortalPartner(nt[0], nt[1]);
      if (pp && pp[0] === popped[0] && pp[1] === popped[1] && path.length >= 2) path.pop();
      this.portalHoldCell = null;
      this.dragChanged = true;
      if (this.audio) this.audio.playBack();
      if (this.hooks.onBack) this.hooks.onBack(nodeIdx);
      return;
    }

    const dr = nr - lr, dc = nc - lc;
    if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
      const candidates = [[lr, nc], [nr, lc]];
      const validBridges = candidates.filter(([br, bc]) => this.canStepTo(nodeIdx, br, bc).ok);
      if (validBridges.length > 0) {
        let chosen = validBridges[0];
        if (validBridges.length === 2 && len >= 2) {
          const prevDr = lr - path[len - 2][0], prevDc = lc - path[len - 2][1];
          const sameDir = validBridges.find(([br, bc]) => (br - lr) === prevDr && (bc - lc) === prevDc);
          if (sameDir) chosen = sameDir;
        }
        const s1 = this._trySingleStep(nodeIdx, chosen[0], chosen[1]);
        if (s1.ok && !this.won && !this.portalHoldCell) {
          this._trySingleStep(nodeIdx, nr, nc);
        }
        return;
      }
    }

    const res = this._trySingleStep(nodeIdx, nr, nc);
    if (!res.ok && res.bump && Date.now() - this.lastErrorTime > 360) {
      this.lastErrorTime = Date.now();
      this.errorNodeIdx = nodeIdx;
      this.errorUntil = Date.now() + 420;
      if (this.audio) this.audio.playBump();
      if (this.hooks.onBump) this.hooks.onBump(nodeIdx, res.reason || 'blocked');
    }
  }

  pointerUp() {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.activeNode = -1;
    if (this.dragChanged && this.dragSnapshot) {
      this.history.push(this.dragSnapshot);
      if (this.history.length > 40) this.history.shift();
      if (!this.won) this._detectDeadIslands();
    }
    this.dragSnapshot = null;
    this.dragChanged = false;
    this.portalHoldCell = null;
  }

  _detectDeadIslands() {
    const R = this.level.rows, C = this.level.cols;
    const occ = Array.from({ length: R }, () => Array(C).fill(false));
    for (const [r, c] of (this.level.walls || [])) occ[r][c] = true;
    for (const [r, c] of (this.level.voids || [])) occ[r][c] = true;
    for (const p of this.paths) for (const [r, c] of p) occ[r][c] = true;

    const tips = [];
    this.level.nodes.forEach((n, idx) => {
      const p = this.paths[idx];
      const rem = n.mystery ? 99 : (n.target - p.length);
      if (rem > 0) tips.push({ r: p[p.length - 1][0], c: p[p.length - 1][1], rem });
    });

    const vis = Array.from({ length: R }, () => Array(C).fill(false));
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const dead = new Set();
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        if (occ[r][c] || vis[r][c]) continue;
        const comp = [], q = [[r, c]], set = new Set([`${r},${c}`]);
        vis[r][c] = true;
        while (q.length) {
          const [cr, cc] = q.shift();
          comp.push([cr, cc]);
          for (const [dr, dc] of dirs) {
            const nr = cr + dr, nc = cc + dc;
            if (nr >= 0 && nr < R && nc >= 0 && nc < C && !occ[nr][nc] && !vis[nr][nc]) {
              vis[nr][nc] = true;
              set.add(`${nr},${nc}`);
              q.push([nr, nc]);
            }
          }
        }
        let budget = 0;
        for (const t of tips) {
          if (dirs.some(([dr, dc]) => set.has(`${t.r + dr},${t.c + dc}`))) budget += t.rem;
        }
        if (budget < comp.length) comp.forEach(([cr, cc]) => dead.add(`${cr},${cc}`));
      }
    }
    this.deadIslandCells = dead;
    this.deadIslandUntil = dead.size > 0 ? Date.now() + 1800 : 0;
  }

  undo() {
    if (this.won || !this.history.length) return false;
    this.paths = this.history.pop();
    this.retractCount += 1;
    this.deadIslandCells.clear();
    if (this.audio) this.audio.playBack();
    return true;
  }

  reset() {
    if (this.won) return false;
    this.history.push(this.clonePaths());
    this.paths = this.level.nodes.map((n, idx) =>
      this.lockedNodes.has(idx) ? n.sol.map(([r, c]) => [r, c]) : [[n.r, n.c]]
    );
    this.retractCount += 1;
    this.highlightedHintNode = -1;
    this.deadIslandCells.clear();
    this.portalHoldCell = null;
    if (this.audio) this.audio.playBack();
    return true;
  }

  triggerHint() {
    if (this.won) return;
    const isSolved = (i) => {
      const cur = this.paths[i], sol = this.level.nodes[i].sol;
      return cur.length === sol.length && cur.every(([r, c], k) => r === sol[k][0] && c === sol[k][1]);
    };
    let targetIdx = this.highlightedHintNode;
    if (targetIdx === -1 || this.lockedNodes.has(targetIdx) || isSolved(targetIdx)) {
      targetIdx = this.level.nodes.findIndex((_, i) => !this.lockedNodes.has(i) && !isSolved(i));
      if (targetIdx === -1) return;
      if (this.freeHintsLeft > 0) {
        this.freeHintsLeft -= 1;
        this.highlightedHintNode = targetIdx;
        if (this.audio) this.audio.playStep(5);
        return;
      }
    }
    this.platform.showRewardedVideoAd((ok) => {
      if (!ok) return;
      const sleepyBefore = this._snapshotSleepyStates();
      const solSet = new Set(this.level.nodes[targetIdx].sol.map(([r, c]) => `${r},${c}`));
      this.history.push(this.clonePaths());
      for (let i = 0; i < this.level.nodes.length; i++) {
        if (i === targetIdx || this.lockedNodes.has(i)) continue;
        if (this.paths[i].some(([r, c]) => solSet.has(`${r},${c}`))) {
          this.paths[i] = [[this.level.nodes[i].r, this.level.nodes[i].c]];
        }
      }
      this.paths[targetIdx] = this.level.nodes[targetIdx].sol.map(([r, c]) => [r, c]);
      this.lockedNodes.add(targetIdx);
      this.highlightedHintNode = -1;
      this.hasMovedInLevel = true;
      const tip = this.paths[targetIdx][this.paths[targetIdx].length - 1];
      if (this.audio) this.audio.playNodeComplete();
      if (this.hooks.onNodeComplete) this.hooks.onNodeComplete(targetIdx, tip[0], tip[1]);
      this._checkSleepyWakes(sleepyBefore);
      if (this._checkWin()) this._triggerWin();
    });
  }

  _checkWin() {
    const { filled, total } = this.getProgress();
    if (filled !== total) return false;
    for (let i = 0; i < this.level.nodes.length; i++) {
      const n = this.level.nodes[i], p = this.paths[i];
      if (!n.mystery && p.length !== n.target) return false;
      if (n.mystery && p.length < 2) return false;
      if (this.getArrow(p[p.length - 1][0], p[p.length - 1][1])) return false;
    }
    return true;
  }

  _triggerWin() {
    this.won = true;
    this.isDragging = false;
    this.activeNode = -1;
    const stars = this.getStarCount();
    if (this.audio) this.audio.playWin();

    const prevBreedsCount = this.unlockedBreeds.size;
    this.level.nodes.forEach((n, idx) => {
      const bIdx = getBoardBreedIndex(idx, this.level.breedOffset || 0, n.straight);
      this.unlockedBreeds.add(bIdx);
    });

    // 小鱼干奖励发放
    let earned = 0;
    if (this.mode === 'main') {
      const firstClear = !this.clearedLevels.has(this.level.id);
      earned = firstClear ? (stars === 3 ? 30 : stars === 2 ? 20 : 12) : 5;
      this.clearedLevels.add(this.level.id);
      this.platform.setStorage('cat_stretch_cleared', [...this.clearedLevels]);
      const prev = this.levelStars[this.level.id] || 0;
      if (stars > prev) {
        this.levelStars[this.level.id] = stars;
        this.platform.setStorage('cat_stretch_stars', this.levelStars);
      }
    } else if (this.mode === 'daily') {
      const today = this.dailyDate || this.getTodayStr();
      const firstToday = !this.dailyDates.has(today);
      earned = firstToday ? 50 : 10;
      if (firstToday) {
        this.dailyDates.add(today);
        this.platform.setStorage('cat_stretch_daily_dates', [...this.dailyDates]);
      }
      if (this.dailyStats.lastDate !== today) {
        this.dailyStats.streak = (this.dailyStats.streak || 0) + 1;
        this.dailyStats.lastDate = today;
        this.platform.setStorage('cat_stretch_daily', this.dailyStats);
      }
    }

    this.lastEarnedFish = earned;
    this.fishCoins += earned;
    this.platform.setStorage('cat_stretch_fish', this.fishCoins);

    this._syncMilestoneBreeds();
    this.platform.setStorage('cat_stretch_breeds', [...this.unlockedBreeds]);
    this.platform.reportEvent('level_win', { level_id: this.level.id, stars, mode: this.mode, earned });

    const newlyUnlocked = this.unlockedBreeds.size > prevBreedsCount;
    if (this.hooks.onWin) this.hooks.onWin({ stars, retracts: this.retractCount, mode: this.mode, newlyUnlocked, earned });
  }

  // ===== GM 工程调试接口 =====
  gmAddFish(delta) {
    this.fishCoins = Math.max(0, (this.fishCoins || 0) + delta);
    this.platform.setStorage('cat_stretch_fish', this.fishCoins);
    return this.fishCoins;
  }

  gmSetFish(val) {
    this.fishCoins = Math.max(0, val);
    this.platform.setStorage('cat_stretch_fish', this.fishCoins);
    return this.fishCoins;
  }

  gmAddHints(delta) {
    this.freeHintsLeft = Math.max(0, (this.freeHintsLeft || 0) + delta);
    return this.freeHintsLeft;
  }

  gmUnlockAllLevels(totalLevels) {
    for (let id = 1; id <= totalLevels; id++) {
      this.clearedLevels.add(id);
      if (!this.levelStars[id]) this.levelStars[id] = 3;
    }
    this.platform.setStorage('cat_stretch_cleared', [...this.clearedLevels]);
    this.platform.setStorage('cat_stretch_stars', this.levelStars);
    this._syncMilestoneBreeds();
  }

  gmUnlockAllBreeds(totalBreeds) {
    for (let i = 0; i < totalBreeds; i++) this.unlockedBreeds.add(i);
    this.platform.setStorage('cat_stretch_breeds', [...this.unlockedBreeds]);
  }

  gmBuyAllDecor(decorItems) {
    decorItems.forEach(it => {
      this.ownedDecor.add(it.id);
      this.placedDecor.add(it.id);
    });
    this.platform.setStorage('cat_stretch_owned_decor', [...this.ownedDecor]);
    this.platform.setStorage('cat_stretch_placed_decor', [...this.placedDecor]);
  }

  gmInstantWin() {
    if (!this.level || this.won) return false;
    this.paths = this.level.nodes.map(n => n.sol.map(([r, c]) => [r, c]));
    this.retractCount = 0;
    this._triggerWin();
    return true;
  }

  gmResetStorage() {
    this.clearedLevels = new Set();
    this.levelStars = {};
    this.unlockedBreeds = new Set([0, 1, 2]);
    this.dailyStats = { streak: 0, lastDate: '' };
    this.dailyDates = new Set();
    this.fishCoins = 15;
    this.freeHintsLeft = 3;
    this.ownedDecor = new Set();
    this.placedDecor = new Set();
    this.platform.setStorage('cat_stretch_cleared', []);
    this.platform.setStorage('cat_stretch_stars', {});
    this.platform.setStorage('cat_stretch_breeds', [0, 1, 2]);
    this.platform.setStorage('cat_stretch_daily', this.dailyStats);
    this.platform.setStorage('cat_stretch_daily_dates', []);
    this.platform.setStorage('cat_stretch_fish', 15);
    this.platform.setStorage('cat_stretch_owned_decor', []);
    this.platform.setStorage('cat_stretch_placed_decor', []);
    this.platform.setStorage('cat_stretch_current_idx', 0);
  }
}

module.exports = PichattoCore;
