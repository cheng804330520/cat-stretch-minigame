// GameRenderer: 纯 Canvas 2D 棋盘、立体材质、滑溜冰面、猫爪开关门、猫咪动态、粒子与新手引导
// 严格遵守微信小游戏红线：零 DOM、零原生 ctx.roundRect、零系统 Emoji

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const BREEDS = [
  { id: 'cat_orange',   name: '大橘猫',     trait: '贪吃圆润', body: '#f6bc7b', dark: '#de873e', outline: '#5c3b28', pattern: 'tabby' },
  { id: 'cat_calico',   name: '三花猫',     trait: '软萌黏人', body: '#fff4e4', dark: '#eb9344', outline: '#5c3b28', pattern: 'calico' },
  { id: 'cat_ragdoll',  name: '布偶猫',     trait: '仙女长毛', body: '#f8eedf', dark: '#9e7d69', outline: '#5c3b28', pattern: 'point' },
  { id: 'cat_british',  name: '英短蓝猫',   trait: '淡定发呆', body: '#8b99ad', dark: '#637185', outline: '#423938', pattern: 'solid' },
  { id: 'cat_tuxedo',   name: '奶牛猫',     trait: '精力旺盛', body: '#3f3d42', dark: '#272529', outline: '#221a18', pattern: 'tuxedo' },
  { id: 'cat_silver',   name: '银渐层',     trait: '精致优雅', body: '#edf0f2', dark: '#a7b0ba', outline: '#55473e', pattern: 'tabby' },
  { id: 'cat_black',    name: '小黑猫',     trait: '神秘机灵', body: '#3a3533', dark: '#221e1d', outline: '#1b1412', pattern: 'solid' },
  { id: 'cat_golden',   name: '金渐层',     trait: '富贵圆脸', body: '#f2c179', dark: '#d69745', outline: '#5c3b28', pattern: 'tabby' },
  { id: 'cat_fold',     name: '白折耳',     trait: '害羞卷卷', body: '#fdf5e6', dark: '#e3cba8', outline: '#63442e', pattern: 'solid' },
  { id: 'cat_siamese',  name: '傲娇暹罗',   trait: '只走直线', body: '#f2e2c8', dark: '#5e4334', outline: '#452b1e', pattern: 'straight' },
  { id: 'cat_maine',    name: '缅因猫',     trait: '温柔巨人', body: '#a88463', dark: '#6c4f37', outline: '#453020', pattern: 'tabby', singleSprite: true },
  { id: 'cat_munchkin', name: '曼基康矮脚', trait: '短腿萌神', body: '#f5d4a6', dark: '#d89b56', outline: '#5c3b28', pattern: 'calico', singleSprite: true },
  { id: 'cat_devon',    name: '德文卷毛',   trait: '大耳精灵', body: '#efe5d8', dark: '#bca996', outline: '#5a4638', pattern: 'point', singleSprite: true },
  { id: 'cat_russian',  name: '俄罗斯蓝猫', trait: '银蓝贵族', body: '#7e8fa3', dark: '#546477', outline: '#353e4a', pattern: 'solid', singleSprite: true },
  { id: 'cat_garfield', name: '加菲猫',     trait: '扁脸躺平', body: '#f09b4c', dark: '#c96c22', outline: '#5c3419', pattern: 'tabby', singleSprite: true },
  { id: 'cat_lihua',    name: '中华狸花猫', trait: '捕鼠冠军', body: '#9b8d79', dark: '#594e40', outline: '#332b22', pattern: 'tabby', singleSprite: true }
];

const NON_STRAIGHT_BREEDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];
function getBoardBreedIndex(idx, breedOffset, straight) {
  if (straight) return 9;
  const pos = (idx + (breedOffset || 0)) % NON_STRAIGHT_BREEDS.length;
  return NON_STRAIGHT_BREEDS[pos];
}

const ROOMS = [
  { name: '客厅木地板', bg: '#e8cfa9', rim: '#cfa97a', cell: '#f9efe0', border: '#e1c9a5', grain: 'rgba(176,126,74,0.13)' },
  { name: '阳光榻榻米', bg: '#cfd7b4', rim: '#adb98c', cell: '#edf1df', border: '#c1cca0', grain: 'rgba(122,138,78,0.14)' },
  { name: '厨房小瓷砖', bg: '#d7e3e8', rim: '#b2c6cf', cell: '#f7fbfc', border: '#cadbe0', grain: 'rgba(255,255,255,0.65)' },
  { name: '阳台小草地', bg: '#c1daa9', rim: '#9abd7b', cell: '#e5f3d8', border: '#b2d097', grain: 'rgba(104,148,72,0.18)' }
];

class GameRenderer {
  constructor(platform) {
    this.platform = platform;
    this.sprites = {};
    this._loadSprites();
    this.particles = [];
    this.floatingTexts = [];
    this.flyingCoins = [];
    this.visTips = {};
    this.nodeBounce = {};
    this.winWaveStart = 0;
    this.winWaveActive = false;
    this.winModalReady = false;
    this.tick = 0;
  }

  _loadSprites() {
    BREEDS.forEach(b => {
      this.sprites[`body_${b.id}`] = this.platform.createImage(`assets/sprites/body_${b.id}.png`);
      if (b.singleSprite) {
        const img = this.platform.createImage(`assets/sprites/${b.id}.png`);
        this.sprites[`${b.id}_idle`] = img;
        this.sprites[`${b.id}_stretch`] = img;
        this.sprites[`${b.id}_happy`] = img;
      } else {
        ['idle', 'stretch', 'happy'].forEach(e => {
          this.sprites[`${b.id}_${e}`] = this.platform.createImage(`assets/sprites/${b.id}_${e}.png`);
        });
      }
    });
    ['prop_yarn', 'prop_fish', 'prop_bag'].forEach(k => {
      this.sprites[k] = this.platform.createImage(`assets/sprites/${k}.png`);
    });
  }

  resetEffects() {
    this.particles = [];
    this.floatingTexts = [];
    this.flyingCoins = [];
    this.visTips = {};
    this.nodeBounce = {};
    this.winWaveStart = 0;
    this.winWaveActive = false;
    this.winModalReady = false;
  }

  spawnFloatingText(x, y, text, color = '#d97706') {
    this.floatingTexts.push({
      x, y, text, color,
      vy: -1.15,
      alpha: 1,
      scale: 0.75,
      age: 0,
      maxAge: 52
    });
  }

  spawnFlyingCoins(fromX, fromY, count = 10) {
    for (let i = 0; i < count; i++) {
      this.flyingCoins.push({
        sx: fromX + (Math.random() - 0.5) * 90,
        sy: fromY + (Math.random() - 0.5) * 70,
        tx: 64,
        ty: 28,
        t: -i * 0.06,
        dur: 0.72 + Math.random() * 0.25,
        arc: -45 - Math.random() * 55
      });
    }
  }

  triggerBounce(nodeIdx, amp = 0.13, dur = 150) {
    this.nodeBounce[nodeIdx] = { start: Date.now(), dur, amp };
  }

  spawnParticles(x, y, count = 6, kind = 'mixed') {
    const colors = kind === 'ice'
      ? ['#38bdf8', '#7dd3fc', '#bae6fd', '#ffffff']
      : ['#ff7a8a', '#f5b942', '#ff9f55', '#8b5cf6', '#34d399'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = 1.2 + Math.random() * 2.2;
      const shapes = kind === 'heart' ? ['heart'] : (kind === 'star' || kind === 'ice') ? ['star'] : ['heart', 'star', 'fish'];
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        size: 5 + Math.random() * 4,
        alpha: 1,
        decay: 0.018 + Math.random() * 0.012,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.14,
        color: colors[i % colors.length],
        shape: shapes[i % shapes.length]
      });
    }
  }

  startWinWave(core, geo) {
    this.winWaveStart = Date.now();
    this.winWaveActive = true;
    this.winModalReady = false;
    this.spawnFlyingCoins(geo.boardX + geo.boardSize / 2, geo.boardY + geo.boardSize / 2, 10);
    core.paths.forEach((p, idx) => {
      const [hr, hc] = p[p.length - 1];
      const hx = geo.ox + (hc + 0.5) * geo.cell;
      const hy = geo.oy + (hr + 0.5) * geo.cell;
      setTimeout(() => {
        this.triggerBounce(idx, 0.22, 280);
        this.spawnParticles(hx, hy, 7, 'mixed');
      }, idx * 90);
    });
  }

  skipWinWave() {
    if (this.winWaveActive && !this.winModalReady) {
      this.winModalReady = true;
      return true;
    }
    return false;
  }

  getMechanismHint(core) {
    if (core.hasMovedInLevel || core.won) return '';
    const lvl = core.level;
    if (lvl.id === 1) return '按住大橘猫顺着格子拖满 4 格，把房间铺满吧';
    if ((lvl.switches || []).length > 0) return '先让猫咪踩住红猫爪开关，围栏门才会打开放行哦';
    if ((lvl.ice || []).length > 0) return '蓝色冰面格非常滑！踩上去会沿当前方向一滑到底';
    if ((lvl.portals || []).length > 0 && lvl.nodes.some(n => n.sleepy)) {
      return '拖进紫色猫隧道会从另一头探出，先铺满其他猫就能唤醒睡猫';
    }
    if ((lvl.portals || []).length > 0) return '拖进紫色猫隧道，猫头会自动从另一端出口探出来';
    if (lvl.nodes.some(n => n.sleepy)) return '带 Zzz 的睡猫要等其他猫咪全部躺好才会醒来哦';
    if ((lvl.voids || []).length > 0) return '异形猫爪房间！镂空处不能经过，铺满所有实心格子即可';
    if (lvl.nodes.some(n => n.mystery)) return '纸袋神秘猫不标固定长度，按提示范围帮它找到落脚处';
    if (lvl.nodes.some(n => n.straight)) return '傲娇暹罗只走直线不能拐弯，先帮它留出直道吧';
    if ((lvl.arrows || []).length > 0) return '踩到小鱼干格子后，必须顺着箭头方向继续往前拉';
    if ((lvl.walls || []).length > 0) return '毛线球障碍格不能穿过，绕开它们铺满所有空地吧';
    return '';
  }

  renderBoard(ctx, core, layout) {
    this.tick += 1;
    const now = Date.now();
    if (this.winWaveActive && !this.winModalReady && now - this.winWaveStart >= 880) {
      this.winModalReady = true;
    }

    const lvl = core.level;
    const room = ROOMS[lvl.roomTheme || 0] || ROOMS[0];
    const { boardX, boardY, boardSize, cell, ox, oy } = layout;

    // 1. 机制轻提示气泡
    const hintText = this.getMechanismHint(core);
    if (hintText) {
      const bw = Math.min(layout.W - 28, Math.max(220, hintText.length * 11.5 + 26));
      const bx = (layout.W - bw) / 2;
      const by = boardY - 34;
      ctx.save();
      ctx.fillStyle = '#fff8ea';
      roundRectPath(ctx, bx, by, bw, 24, 12);
      ctx.fill();
      ctx.strokeStyle = '#e7cfa5';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#7c4f2b';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hintText, layout.W / 2, by + 12.5);
      ctx.restore();
    }

    // 2. 3D 立体猫窝托盘外框
    ctx.save();
    ctx.fillStyle = 'rgba(92, 59, 40, 0.12)';
    roundRectPath(ctx, boardX + 2, boardY + 9, boardSize, boardSize, 22);
    ctx.fill();
    ctx.fillStyle = room.rim;
    roundRectPath(ctx, boardX, boardY + 6, boardSize, boardSize, 20);
    ctx.fill();
    ctx.fillStyle = room.bg;
    roundRectPath(ctx, boardX, boardY, boardSize, boardSize, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 3. 格子、房间纹理、滑溜冰面、毛线球、小鱼干箭头
    const deadActive = core.deadIslandCells.size > 0 && now < core.deadIslandUntil;
    const deadPulse = deadActive ? (0.35 + 0.35 * Math.sin(this.tick * 0.25)) : 0;

    for (let r = 0; r < lvl.rows; r++) {
      for (let c = 0; c < lvl.cols; c++) {
        if (core.isVoid(r, c)) continue;
        const x = ox + c * cell + 3;
        const y = oy + r * cell + 3;
        const s = cell - 6;
        const rad = Math.min(11, s * 0.18);
        const iceTile = core.isIce(r, c);

        ctx.save();
        ctx.fillStyle = iceTile ? '#dff4ff' : room.cell;
        roundRectPath(ctx, x, y, s, s, rad);
        ctx.fill();

        if (iceTile) {
          this._drawIceTileDetail(ctx, x, y, s, rad);
        } else {
          this._drawRoomTileDetail(ctx, lvl.roomTheme || 0, x, y, s, r, c, room.grain);
        }

        ctx.strokeStyle = iceTile ? '#7dd3fc' : room.border;
        ctx.lineWidth = iceTile ? 1.6 : 1.1;
        roundRectPath(ctx, x, y, s, s, rad);
        ctx.stroke();

        if (deadActive && core.deadIslandCells.has(`${r},${c}`)) {
          ctx.fillStyle = `rgba(239, 68, 68, ${deadPulse * 0.42})`;
          roundRectPath(ctx, x, y, s, s, rad);
          ctx.fill();
        }
        ctx.restore();

        if (core.isWall(r, c)) {
          const sp = this.sprites.prop_yarn;
          if (sp && sp.complete) ctx.drawImage(sp, x + 2, y + 2, s - 4, s - 4);
        }

        const arrow = core.getArrow(r, c);
        if (arrow) {
          const sp = this.sprites.prop_fish;
          if (sp && sp.complete) {
            ctx.save();
            ctx.globalAlpha = 0.85;
            ctx.drawImage(sp, x + s * 0.16, y + s * 0.16, s * 0.68, s * 0.68);
            ctx.restore();
          }
          this._drawDirectionArrow(ctx, x + s / 2, y + s / 2, s * 0.34, arrow.dir);
        }
      }
    }

    // 4. 猫爪开关与围栏门底层连线 + 开关底盘
    if (lvl.switches && lvl.switches.length > 0) {
      this._drawSwitchesUnder(ctx, core, lvl.switches, ox, oy, cell);
    }

    // 5. 猫隧道底层传送门
    if (lvl.portals && lvl.portals.length > 0) {
      this._drawPortals(ctx, lvl.portals, ox, oy, cell);
    }

    // 5.5 沿路闪亮金鱼干拾取物
    if (lvl.pickups && lvl.pickups.length > 0) {
      this._drawPickups(ctx, core, lvl.pickups, ox, oy, cell);
    }

    // 6. 渲染所有猫咪
    lvl.nodes.forEach((n, idx) => {
      this._drawCat(ctx, core, n, idx, ox, oy, cell, now);
    });

    // 7. 未打开的围栏门栅栏画在最顶层，一目了然不可通行
    if (lvl.switches && lvl.switches.length > 0) {
      this._drawLockedGatesOver(ctx, core, lvl.switches, ox, oy, cell);
    }

    // 8. 第 1 关首步猫爪手势引导
    if (lvl.id === 1 && !core.hasMovedInLevel && !core.won && lvl.nodes.length > 0) {
      this._drawLv1Tutorial(ctx, lvl.nodes[0].sol, ox, oy, cell);
    }

    // 9. 粒子、飘字与结算飞币
    this._updateAndDrawParticles(ctx);
    this._updateAndDrawFloatingTexts(ctx);
    this._updateAndDrawFlyingCoins(ctx);
  }

  _drawIceTileDetail(ctx, x, y, s, rad) {
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, x + 1, y + 1, s - 2, s - 2, rad);
    ctx.clip();
    // 斜向晶莹高光条
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + s * 0.18, y + s * 0.45);
    ctx.lineTo(x + s * 0.45, y + s * 0.18);
    ctx.moveTo(x + s * 0.48, y + s * 0.82);
    ctx.lineTo(x + s * 0.82, y + s * 0.48);
    ctx.stroke();

    // 中心小冰晶星芒
    const cx = x + s / 2, cy = y + s / 2;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.4;
    const r = s * 0.14;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
    ctx.moveTo(cx - r * 0.7, cy - r * 0.7); ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
    ctx.moveTo(cx + r * 0.7, cy - r * 0.7); ctx.lineTo(cx - r * 0.7, cy + r * 0.7);
    ctx.stroke();
    ctx.restore();
  }

  _drawSwitchesUnder(ctx, core, switches, ox, oy, cell) {
    switches.forEach(sw => {
      const pressed = core.isSwitchPressed(sw);
      const sx = ox + (sw.c + 0.5) * cell;
      const sy = oy + (sw.r + 0.5) * cell;
      const gx = ox + (sw.gate[1] + 0.5) * cell;
      const gy = oy + (sw.gate[0] + 0.5) * cell;

      // 开关到围栏门的虚线连线
      ctx.save();
      ctx.strokeStyle = pressed ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.38)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.setLineDash([]);

      // 地板上的猫爪按钮
      ctx.fillStyle = pressed ? 'rgba(16, 185, 129, 0.22)' : 'rgba(244, 63, 94, 0.18)';
      ctx.beginPath();
      ctx.arc(sx, sy, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pressed ? '#10b981' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 按钮中心矢量小猫爪
      ctx.fillStyle = pressed ? '#10b981' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(sx, sy + 3, cell * 0.11, 0, Math.PI * 2);
      ctx.fill();
      [[-7, -5], [0, -8], [7, -5]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(sx + dx, sy + dy, cell * 0.048, 0, Math.PI * 2);
        ctx.fill();
      });

      // 已打开的围栏门绿框提示
      if (pressed) {
        const rx = ox + sw.gate[1] * cell + 5;
        const ry = oy + sw.gate[0] * cell + 5;
        const rs = cell - 10;
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        roundRectPath(ctx, rx, ry, rs, rs, 8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });
  }

  _drawLockedGatesOver(ctx, core, switches, ox, oy, cell) {
    switches.forEach(sw => {
      if (core.isSwitchPressed(sw)) return;
      const rx = ox + sw.gate[1] * cell + 5;
      const ry = oy + sw.gate[0] * cell + 5;
      const rs = cell - 10;
      ctx.save();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
      roundRectPath(ctx, rx, ry, rs, rs, 9);
      ctx.fill();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // 木质/红白围栏竖杆
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 1; i <= 3; i++) {
        const bx = rx + (rs * i) / 4;
        ctx.beginPath();
        ctx.moveTo(bx, ry + 7);
        ctx.lineTo(bx, ry + rs - 7);
        ctx.stroke();
      }
      // 横梁
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(rx + 6, ry + rs * 0.35); ctx.lineTo(rx + rs - 6, ry + rs * 0.35);
      ctx.moveTo(rx + 6, ry + rs * 0.68); ctx.lineTo(rx + rs - 6, ry + rs * 0.68);
      ctx.stroke();
      ctx.restore();
    });
  }

  _drawRoomTileDetail(ctx, theme, x, y, s, r, c, grain) {
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, x + 1, y + 1, s - 2, s - 2, Math.min(10, s * 0.16));
    ctx.clip();
    if (theme === 0) {
      ctx.strokeStyle = grain;
      ctx.lineWidth = 1;
      for (let k = 1; k <= 2; k++) {
        const ly = y + (s * k) / 3 + ((r + c) % 2 ? 2 : -2);
        ctx.beginPath(); ctx.moveTo(x + 3, ly); ctx.lineTo(x + s - 3, ly); ctx.stroke();
      }
    } else if (theme === 1) {
      ctx.strokeStyle = grain;
      ctx.lineWidth = 0.8;
      for (let ly = y + 6; ly < y + s - 4; ly += 6) {
        ctx.beginPath(); ctx.moveTo(x + 3, ly); ctx.lineTo(x + s - 3, ly); ctx.stroke();
      }
    } else if (theme === 2) {
      ctx.strokeStyle = grain;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x + 4, y + s - 6); ctx.lineTo(x + 4, y + 4); ctx.lineTo(x + s - 6, y + 4); ctx.stroke();
    } else if (theme === 3 && (r * 3 + c) % 4 === 0) {
      ctx.strokeStyle = grain;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      const gx = x + s * 0.78, gy = y + s * 0.82;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 6);
      ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawDirectionArrow(ctx, cx, cy, len, dir) {
    ctx.save();
    ctx.translate(cx, cy);
    const rot = dir === 'R' ? 0 : dir === 'D' ? Math.PI / 2 : dir === 'L' ? Math.PI : -Math.PI / 2;
    ctx.rotate(rot);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0); ctx.lineTo(len * 0.55, 0);
    ctx.moveTo(len * 0.15, -len * 0.42); ctx.lineTo(len * 0.55, 0); ctx.lineTo(len * 0.15, len * 0.42);
    ctx.stroke();
    ctx.strokeStyle = '#e06d2c';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  _drawPortals(ctx, portals, ox, oy, cell) {
    portals.forEach(pair => {
      const ax = ox + (pair.a[1] + 0.5) * cell;
      const ay = oy + (pair.a[0] + 0.5) * cell;
      const bx = ox + (pair.b[1] + 0.5) * cell;
      const by = oy + (pair.b[0] + 0.5) * cell;

      ctx.save();
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.36)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -(this.tick * 0.45);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.restore();

      [[ax, ay], [bx, by]].forEach(([px, py]) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
        ctx.beginPath(); ctx.arc(0, 0, cell * 0.36, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, cell * 0.33, 0, Math.PI * 2); ctx.stroke();

        ctx.rotate(this.tick * 0.04);
        ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let t = 0; t < Math.PI * 2.2; t += 0.25) {
          const rad = (t / (Math.PI * 2.2)) * cell * 0.24;
          const sx = Math.cos(t) * rad, sy = Math.sin(t) * rad;
          if (t === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      });
    });
  }

  _drawCat(ctx, core, n, idx, ox, oy, cell, now) {
    const p = core.paths[idx];
    const breed = BREEDS[getBoardBreedIndex(idx, core.level.breedOffset || 0, n.straight)];
    const strokeW = cell * 0.68;
    const isComplete = !n.mystery && p.length === n.target;
    const isSleepy = core.isSleepyLocked(idx);
    const isHint = core.highlightedHintNode === idx;

    const segments = [];
    let curSeg = [p[0]];
    for (let k = 1; k < p.length; k++) {
      const prev = p[k - 1], curr = p[k];
      if (Math.abs(curr[0] - prev[0]) + Math.abs(curr[1] - prev[1]) > 1) {
        segments.push(curSeg);
        curSeg = [curr];
      } else {
        curSeg.push(curr);
      }
    }
    segments.push(curSeg);

    const [sr, sc] = p[0];
    const sx = ox + (sc + 0.5) * cell;
    const sy = oy + (sr + 0.5) * cell;
    if (!(n.mystery && p.length === 1 && !core.won)) {
      this._drawWaggingTail(ctx, sx, sy, p, cell, breed, idx);
    }

    // 计算 60fps 平滑插值猫头坐标 + 手指微跟手弹性牵引（彻底消除跳格顿挫！）
    const [hr, hc] = p[p.length - 1];
    const targetHx = ox + (hc + 0.5) * cell;
    const targetHy = oy + (hr + 0.5) * cell;
    let pullX = 0, pullY = 0, pullRatio = 0;
    if (core.isDragging && core.activeNode === idx && core.hasDragPx && !core.won) {
      const ddx = core.dragPxX - targetHx;
      const ddy = core.dragPxY - targetHy;
      const dist = Math.hypot(ddx, ddy);
      if (dist > 1) {
        const maxPull = cell * 0.28;
        const mag = maxPull * (1 - Math.exp(-dist / (cell * 0.55)));
        pullX = (ddx / dist) * mag;
        pullY = (ddy / dist) * mag;
        pullRatio = mag / maxPull;
      }
    }
    const goalX = targetHx + pullX;
    const goalY = targetHy + pullY;
    let vt = this.visTips[idx];
    if (!vt || Math.hypot(goalX - vt.x, goalY - vt.y) > cell * 2.3) {
      vt = { x: goalX, y: goalY };
      this.visTips[idx] = vt;
    } else {
      vt.x += (goalX - vt.x) * 0.44;
      vt.y += (goalY - vt.y) * 0.44;
    }
    const dynStrokeW = strokeW * (1 - pullRatio * 0.11);

    segments.forEach((seg, segIdx) => {
      const isLastSeg = (segIdx === segments.length - 1);
      const stretchedFromStart = isLastSeg && seg.length === 1 && Math.hypot(vt.x - sx, vt.y - sy) > 2.5;
      if (seg.length < 2 && !stretchedFromStart) return;
      const trace = (dy = 0) => {
        ctx.beginPath();
        if (stretchedFromStart) {
          ctx.moveTo(sx, sy + dy);
          ctx.lineTo(vt.x, vt.y + dy);
          return;
        }
        seg.forEach(([r, c], k) => {
          const isTip = isLastSeg && k === seg.length - 1;
          const px = isTip ? vt.x : (ox + (c + 0.5) * cell);
          const py = (isTip ? vt.y : (oy + (r + 0.5) * cell)) + dy;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(74, 46, 27, 0.16)';
      ctx.lineWidth = dynStrokeW + 6;
      trace(3.5); ctx.stroke();

      ctx.strokeStyle = breed.outline;
      ctx.lineWidth = dynStrokeW + 5;
      trace(0); ctx.stroke();

      ctx.strokeStyle = breed.body;
      ctx.lineWidth = dynStrokeW;
      trace(0); ctx.stroke();

      if (breed.pattern === 'tabby' || breed.pattern === 'calico') {
        ctx.strokeStyle = breed.dark;
        ctx.lineWidth = dynStrokeW * 0.24;
        ctx.setLineDash(breed.pattern === 'tabby' ? [4, 10] : [8, 14]);
        trace(0); ctx.stroke();
        ctx.setLineDash([]);
      } else if (breed.pattern === 'tuxedo') {
        ctx.strokeStyle = '#f8f6f2';
        ctx.lineWidth = dynStrokeW * 0.36;
        trace(0); ctx.stroke();
      } else if (breed.pattern === 'straight') {
        ctx.strokeStyle = breed.dark;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        trace(0); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = dynStrokeW * 0.18;
      trace(-dynStrokeW * 0.14); ctx.stroke();
      ctx.restore();
    });

    if (n.mystery && !core.won) {
      const bag = this.sprites.prop_bag;
      if (bag && bag.complete) {
        const bsz = cell * (p.length > 1 ? 0.78 : 0.92);
        ctx.drawImage(bag, sx - bsz / 2, sy - bsz / 2, bsz, bsz);
      }
    }

    let hx = vt.x;
    const hy = vt.y;

    if (core.errorNodeIdx === idx && now < core.errorUntil) {
      const t = (core.errorUntil - now) / 420;
      hx += Math.sin(t * Math.PI * 6) * 5.5 * t;
    }

    let scale = 1;
    const bInfo = this.nodeBounce[idx];
    if (bInfo) {
      const el = now - bInfo.start;
      if (el < bInfo.dur) scale = 1 + Math.sin((el / bInfo.dur) * Math.PI) * bInfo.amp;
      else delete this.nodeBounce[idx];
    }

    if (isHint && !core.won) {
      const haloR = cell * (0.46 + 0.05 * Math.sin(this.tick * 0.16));
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(hx, hy, haloR, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    if (p.length >= 2) {
      const [pr, pc] = p[p.length - 2];
      if (Math.abs(hr - pr) + Math.abs(hc - pc) === 1) {
        this._drawFrontPaws(ctx, hx, hy, hr - pr, hc - pc, cell, breed);
      }
    }

    const showBagOnly = n.mystery && p.length === 1 && !core.won;
    if (!showBagOnly) {
      const expr = (core.won || isComplete) ? 'happy' : (p.length >= 3 ? 'stretch' : 'idle');
      const sp = this.sprites[`${breed.id}_${expr}`];
      if (sp && sp.complete) {
        const sz = cell * 0.94 * scale;
        ctx.save();
        if (isSleepy) ctx.globalAlpha = 0.78;
        ctx.drawImage(sp, hx - sz / 2, hy - sz / 2, sz, sz);
        ctx.restore();
      }
    }

    if (isSleepy && !core.won) {
      this._drawSleepyZzz(ctx, hx + cell * 0.24, hy - cell * 0.28, cell);
    }

    if (n.straight && p.length === 1 && !core.won) {
      ctx.save();
      ctx.fillStyle = '#5e4334';
      roundRectPath(ctx, hx - cell * 0.22, hy - cell * 0.44, cell * 0.44, cell * 0.16, 4);
      ctx.fill();
      ctx.strokeStyle = '#fff8ee';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(hx - cell * 0.13, hy - cell * 0.36); ctx.lineTo(hx + cell * 0.13, hy - cell * 0.36); ctx.stroke();
      ctx.restore();
    }

    if (!core.won) {
      const bx = hx + cell * 0.28, by = hy + cell * 0.28, br = cell * 0.175;
      ctx.save();
      ctx.fillStyle = isSleepy ? '#60a5fa' : (isComplete ? '#10b981' : '#fffdf8');
      ctx.strokeStyle = '#5c3b28';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (isComplete) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(bx - br * 0.42, by + br * 0.02);
        ctx.lineTo(bx - br * 0.08, by + br * 0.36);
        ctx.lineTo(bx + br * 0.46, by - br * 0.32);
        ctx.stroke();
      } else {
        const lbl = n.mystery
          ? (n.rangeLabel || '?')
          : (p.length === 1 ? String(n.target) : `+${n.target - p.length}`);
        ctx.fillStyle = isSleepy ? '#ffffff' : '#4a2e1b';
        ctx.font = `bold ${Math.round(cell * (lbl.length >= 3 ? 0.16 : 0.2))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, bx, by + 0.5);
      }
      ctx.restore();
    }
  }

  _drawWaggingTail(ctx, sx, sy, p, cell, breed, idx) {
    let ang = -Math.PI * 0.75;
    if (p.length >= 2) {
      const dr = p[1][0] - p[0][0], dc = p[1][1] - p[0][1];
      ang = Math.atan2(-dr, -dc);
    }
    const wag = Math.sin(this.tick * 0.09 + idx * 1.7) * 0.32;
    const len = cell * 0.36;
    const tx = sx + Math.cos(ang + wag) * len;
    const ty = sy + Math.sin(ang + wag) * len;
    const cx = sx + Math.cos(ang - wag * 0.6) * len * 0.55;
    const cy = sy + Math.sin(ang - wag * 0.6) * len * 0.55;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = breed.outline;
    ctx.lineWidth = cell * 0.17 + 3;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
    ctx.strokeStyle = breed.dark;
    ctx.lineWidth = cell * 0.14;
    ctx.stroke();
    ctx.restore();
  }

  _drawFrontPaws(ctx, hx, hy, dr, dc, cell, breed) {
    const ang = Math.atan2(dr, dc);
    const px1 = hx + Math.cos(ang + 0.85) * cell * 0.32;
    const py1 = hy + Math.sin(ang + 0.85) * cell * 0.32;
    const px2 = hx + Math.cos(ang - 0.85) * cell * 0.32;
    const py2 = hy + Math.sin(ang - 0.85) * cell * 0.32;
    ctx.save();
    [[px1, py1], [px2, py2]].forEach(([px, py]) => {
      ctx.fillStyle = breed.body;
      ctx.strokeStyle = breed.outline;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, cell * 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  _drawSleepyZzz(ctx, x, y) {
    const floatY = Math.sin(this.tick * 0.08) * 3;
    ctx.save();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    [[0, 0, 8], [9, -9, 6]].forEach(([dx, dy, s]) => {
      const zx = x + dx, zy = y + dy + floatY;
      ctx.beginPath();
      ctx.moveTo(zx, zy); ctx.lineTo(zx + s, zy); ctx.lineTo(zx, zy + s); ctx.lineTo(zx + s, zy + s);
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawLv1Tutorial(ctx, sol, ox, oy, cell) {
    if (!sol || sol.length < 2) return;
    const cycle = (this.tick % 96) / 96;
    const segFloat = cycle * (sol.length - 1);
    const segIdx = Math.min(sol.length - 2, Math.floor(segFloat));
    const frac = segFloat - segIdx;
    const [r0, c0] = sol[segIdx];
    const [r1, c1] = sol[segIdx + 1];
    const px = ox + (c0 + (c1 - c0) * frac + 0.5) * cell;
    const py = oy + (r0 + (r1 - r0) * frac + 0.5) * cell;

    ctx.save();
    ctx.strokeStyle = 'rgba(234, 138, 62, 0.52)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    sol.forEach(([r, c], i) => {
      const gx = ox + (c + 0.5) * cell;
      const gy = oy + (r + 0.5) * cell;
      if (i === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(px, py);
    ctx.fillStyle = 'rgba(255, 252, 245, 0.92)';
    ctx.strokeStyle = '#d97736';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 4, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    [[-9, -8], [0, -12], [9, -8]].forEach(([tx, ty]) => {
      ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  _updateAndDrawParticles(ctx) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.06;
      pt.rot += pt.vrot;
      pt.alpha -= pt.decay;
      if (pt.alpha <= 0) { this.particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      if (pt.shape === 'heart') {
        const s = pt.size * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, s);
        ctx.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.8, -s * 1.6, 0, -s * 0.5);
        ctx.bezierCurveTo(s * 0.8, -s * 1.6, s * 1.6, -s * 0.2, 0, s);
        ctx.fill();
      } else if (pt.shape === 'star') {
        this._drawStarPath(ctx, 0, 0, pt.size, pt.size * 0.45);
        ctx.fill();
      } else {
        const s = pt.size;
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.85, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(-s * 1.35, -s * 0.45); ctx.lineTo(-s * 1.35, s * 0.45); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawPickups(ctx, core, pickups, ox, oy, cell) {
    const bob = Math.sin(this.tick * 0.11) * 2.5;
    const pulse = 0.24 + 0.12 * Math.sin(this.tick * 0.14);
    for (const [r, c] of pickups) {
      if (core.collectedPickups.has(`${r},${c}`)) continue;
      const cx = ox + (c + 0.5) * cell;
      const cy = oy + (r + 0.5) * cell + bob;
      const sz = Math.min(13, cell * 0.24);
      ctx.save();
      ctx.fillStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, sz * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(sz * 0.12, 0, sz * 0.72, sz * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-sz * 0.4, 0);
      ctx.lineTo(-sz * 0.95, -sz * 0.42);
      ctx.lineTo(-sz * 0.95, sz * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(sz * 0.44, -sz * 0.08, sz * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _updateAndDrawFloatingTexts(ctx) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += 1;
      ft.y += ft.vy;
      ft.vy *= 0.96;
      ft.scale += (1.05 - ft.scale) * 0.22;
      ft.alpha = ft.age > ft.maxAge * 0.6
        ? Math.max(0, 1 - (ft.age - ft.maxAge * 0.6) / (ft.maxAge * 0.4))
        : 1;
      if (ft.age >= ft.maxAge) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(ft.scale, ft.scale);
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#fffdf8';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  _updateAndDrawFlyingCoins(ctx) {
    for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
      const fc = this.flyingCoins[i];
      fc.t += 0.032;
      if (fc.t < 0) continue;
      const p = Math.min(1, fc.t / fc.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const cx = fc.sx + (fc.tx - fc.sx) * ease;
      const cy = fc.sy + (fc.ty - fc.sy) * ease + Math.sin(p * Math.PI) * fc.arc;
      ctx.save();
      ctx.globalAlpha = 1 - p * 0.35;
      ctx.translate(cx, cy);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(1, 0, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(-9, -4); ctx.lineTo(-9, 4); ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (p >= 1) this.flyingCoins.splice(i, 1);
    }
  }

  _drawStarPath(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
}

module.exports = { GameRenderer, BREEDS, ROOMS, roundRectPath, getBoardBreedIndex };
