// PichattoCore: 零 DOM 依赖纯逻辑核心层（可直接用于微信小游戏 / Cocos / Laya）
class PichattoCore {
  constructor(platform, hooks) {
    this.platform = platform;
    this.hooks = hooks || {};
    this.level = null;
    this.levelIdx = 0;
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
    this.lastErrorTime = 0;
    this.errorNodeIdx = -1;
    this.errorUntil = 0;
    this.clearedLevels = new Set(platform.getStorage('cat_stretch_cleared', []));
    this.levelStars = platform.getStorage('cat_stretch_stars', {});
    this.unlockedBreeds = new Set(platform.getStorage('cat_stretch_breeds', ['cat_orange']));
    this.dailyState = platform.getStorage('cat_stretch_daily', {
      lastDate: '',
      streak: 0,
      completedDates: []
    });
    this.isDailyMode = false;
  }

  loadLevel(lvlObj, idx = 0) {
    this.level = lvlObj;
    this.levelIdx = idx;
    this.paths = lvlObj.nodes.map(n => [[n.r, n.c]]);
    this.lockedNodes = new Set();
    this.history = [];
    this.activeNode = -1;
    this.isDragging = false;
    this.retractCount = 0;
    this.highlightedHintNode = -1;
    this.deadIslandCells.clear();
    this.deadIslandUntil = 0;
    this.won = false;
    if (this.hooks.onLevelLoaded) this.hooks.onLevelLoaded(lvlObj, idx);
  }

  clonePaths() { return this.paths.map(p => p.map(([r, c]) => [r, c])); }
  isVoid(r, c) { return (this.level.voids || []).some(([vr, vc]) => vr === r && vc === c); }
  isWall(r, c) { return (this.level.walls || []).some(([wr, wc]) => wr === r && wc === c); }
  isBlockedCell(r, c) { return this.isVoid(r, c) || this.isWall(r, c); }
  getArrow(r, c) { return (this.level.arrows || []).find(a => a.r === r && a.c === c) || null; }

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
    // Wakes up only when every other non-sleepy cat has reached its target length!
    for (let i = 0; i < this.level.nodes.length; i++) {
      if (i === nodeIdx) continue;
      const other = this.level.nodes[i];
      if (!other.mystery && this.paths[i].length !== other.target) return true;
    }
    return false;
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
      this.platform.sfxBump();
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
      this.platform.sfxBack();
      return;
    }
    if (occ.stepIdx < path.length - 1) {
      this.paths[occ.nodeIdx] = path.slice(0, occ.stepIdx + 1);
      this.dragChanged = true;
      this.retractCount += 1;
      this.platform.sfxBack();
    }
  }

  pointerMoveCell(nr, nc) {
    if (!this.isDragging || this.activeNode === -1 || this.won) return;
    const nodeIdx = this.activeNode;
    const path = this.paths[nodeIdx];
    const len = path.length;
    const [lr, lc] = path[len - 1];
    if (nr === lr && nc === lc) return;

    if (this.portalHoldCell && this.portalHoldCell[0] === nr && this.portalHoldCell[1] === nc) return;
    if (this.portalHoldCell && len >= 3 && path[len - 3][0] === nr && path[len - 3][1] === nc) { path.pop(); path.pop(); this.portalHoldCell = null; this.dragChanged = true; this.platform.sfxBack(); return; }
    if (len >= 2 && path[len - 2][0] === nr && path[len - 2][1] === nc) {
      const popped = path.pop();
      const nt = path[path.length - 1];
      const pp = this.getPortalPartner(nt[0], nt[1]);
      if (pp && pp[0] === popped[0] && pp[1] === popped[1] && path.length >= 2) path.pop();
      this.portalHoldCell = null;
      this.dragChanged = true;
      this.platform.sfxBack();
      return;
    }

    // Auto-jump through cat tunnel portal if stepping onto portal A and dragging near portal B
    const res = this.canStepTo(nodeIdx, nr, nc);
    if (res.ok) {
      path.push([nr, nc]);
      this.dragChanged = true;
      if (this.highlightedHintNode === nodeIdx) this.highlightedHintNode = -1;
      // If stepped onto a portal cell and its partner is free & budget allows, auto-emerge!
      const partner = this.getPortalPartner(nr, nc);
      const node = this.level.nodes[nodeIdx];
      if (partner && !this.getOccupant(partner[0], partner[1]) && (node.mystery || path.length < node.target)) {
        path.push([partner[0], partner[1]]);
        this.portalHoldCell = [nr, nc];
        if (this.hooks.onPortalJump) this.hooks.onPortalJump(nodeIdx, [nr, nc], partner);
      } else { this.portalHoldCell = null; }
      if (!node.mystery && path.length === node.target) this.platform.sfxCompleteNode();
      else this.platform.sfxStep(path.length);
      if (this._checkWin()) this._triggerWin();
    } else if (res.bump && Date.now() - this.lastErrorTime > 360) {
      this.lastErrorTime = Date.now();
      this.errorNodeIdx = nodeIdx;
      this.errorUntil = Date.now() + 420;
      this.platform.sfxBump();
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
    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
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
              vis[nr][nc] = true; set.add(`${nr},${nc}`); q.push([nr, nc]);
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
    if (this.won || !this.history.length) return;
    this.paths = this.history.pop();
    this.retractCount += 1;
    this.deadIslandCells.clear();
    this.platform.sfxBack();
  }

  reset() {
    this.history.push(this.clonePaths());
    this.paths = this.level.nodes.map((n, idx) =>
      this.lockedNodes.has(idx) ? n.sol.map(([r, c]) => [r, c]) : [[n.r, n.c]]
    );
    this.retractCount += 1;
    this.highlightedHintNode = -1;
    this.deadIslandCells.clear();
    this.won = false;
    this.platform.sfxBack();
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
        this.platform.sfxStep(5);
        return;
      }
    }
    this.platform.showRewardedVideoAd((ok) => {
      if (!ok) return;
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
      this.platform.sfxCompleteNode();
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
    this.platform.sfxWin();

    const stars = this.getStarCount();
    const BREED_IDS = [
      'cat_orange', 'cat_calico', 'cat_ragdoll', 'cat_british', 'cat_tuxedo',
      'cat_silver', 'cat_black', 'cat_golden', 'cat_fold', 'cat_siamese'
    ];
    (this.level.nodes || []).forEach((n, idx) => {
      const bId = n.straight ? BREED_IDS[9] : BREED_IDS[(idx + (this.level.breedOffset || 0)) % 9];
      this.unlockedBreeds.add(bId);
    });
    this.platform.setStorage('cat_stretch_breeds', [...this.unlockedBreeds]);

    if (this.isDailyMode) {
      this.markDailyCompleted();
    } else {
      this.clearedLevels.add(this.level.id);
      this.platform.setStorage('cat_stretch_cleared', [...this.clearedLevels]);
      const prev = this.levelStars[this.level.id] || 0;
      if (stars > prev) {
        this.levelStars[this.level.id] = stars;
        this.platform.setStorage('cat_stretch_stars', this.levelStars);
      }
    }

    if (this.hooks.onWin) {
      this.hooks.onWin({
        stars,
        retracts: this.retractCount,
        isDaily: this.isDailyMode,
        dailyStreak: this.dailyState.streak
      });
    }
  }

  getLevelStars(levelId) {
    return this.levelStars[levelId] || 0;
  }

  getUnlockedCount(totalLevels) {
    let maxCleared = 0;
    this.clearedLevels.forEach((id) => {
      if (typeof id === 'number' && id > maxCleared) maxCleared = id;
    });
    return Math.min(totalLevels, Math.max(10, maxCleared + 1));
  }

  getDailyDateStr(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  getDailyChallengeLevel(levels, dateStr) {
    const key = dateStr || this.getDailyDateStr();
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) {
      hash ^= key.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % levels.length;
    const base = levels[idx];
    return Object.assign({}, base, {
      id: `daily_${key}`,
      title: `每日挑战 · ${key}`,
      isDaily: true,
      dailyDate: key
    });
  }

  isDailyCompletedToday() {
    const today = this.getDailyDateStr();
    return (this.dailyState.completedDates || []).includes(today);
  }

  markDailyCompleted() {
    const today = this.getDailyDateStr();
    const list = this.dailyState.completedDates || [];
    if (!list.includes(today)) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yStr = this.getDailyDateStr(yesterday);
      const nextStreak = this.dailyState.lastDate === yStr ? (this.dailyState.streak || 0) + 1 : 1;
      list.push(today);
      if (list.length > 60) list.shift();
      this.dailyState = {
        lastDate: today,
        streak: nextStreak,
        completedDates: list
      };
      this.platform.setStorage('cat_stretch_daily', this.dailyState);
    }
  }
}

module.exports = PichattoCore;
