// src/renderer.js: 纯 Canvas 2D 棋盘与猫咪渲染器（零 DOM、零 roundRect、零系统 Emoji）

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const BREEDS = [
  { id: 'cat_orange',  name: '大橘猫',   tag: '干饭第一名', body: '#f6bc7b', dark: '#de873e', outline: '#5c3b28', pattern: 'tabby' },
  { id: 'cat_calico',  name: '三花猫',   tag: '温柔甜心',   body: '#fff4e4', dark: '#f09b4a', accent: '#4a3a35', outline: '#5c3b28', pattern: 'calico' },
  { id: 'cat_ragdoll', name: '布偶猫',   tag: '软绵绵仙女', body: '#f8eedf', dark: '#9e7d69', outline: '#5c3b28', pattern: 'point' },
  { id: 'cat_british', name: '英短蓝猫', tag: '稳重小胖墩', body: '#8694a8', dark: '#637185', outline: '#463a37', pattern: 'solid' },
  { id: 'cat_tuxedo',  name: '奶牛猫',   tag: '拆家小能手', body: '#f7f5f2', dark: '#363439', outline: '#2b1d17', pattern: 'cow' },
  { id: 'cat_silver',  name: '银渐层',   tag: '优雅贵公子', body: '#eef0f2', dark: '#a9b2bc', outline: '#59483e', pattern: 'tabby' },
  { id: 'cat_black',   name: '小黑猫',   tag: '神秘煤球',   body: '#3a3533', dark: '#221e1d', outline: '#1e1613', pattern: 'solid' },
  { id: 'cat_golden',  name: '金渐层',   tag: '招财小元宝', body: '#f2c179', dark: '#d69745', outline: '#5c3b28', pattern: 'tabby' },
  { id: 'cat_fold',    name: '折耳猫',   tag: '软糯小汤圆', body: '#fdf5e6', dark: '#e3cba8', outline: '#63442e', pattern: 'spot' },
  { id: 'cat_siamese', name: '傲娇暹罗', tag: '只走直线',   body: '#f2e2c8', dark: '#5e4334', outline: '#452b1e', pattern: 'siamese' }
];

const ROOMS = [
  { name: '客厅木地板', bg: '#e9d3b0', shellBorder: '#d3b283', cell: '#f8ecda', border: '#e0c69f', accent: '#d8b98c', type: 'wood' },
  { name: '和风榻榻米', bg: '#d4dcb8', shellBorder: '#b2be8d', cell: '#ebefdc', border: '#c2cc9f', accent: '#b7c491', type: 'tatami' },
  { name: '浴室小瓷砖', bg: '#dce7eb', shellBorder: '#b8ccd4', cell: '#f7fbfc', border: '#cedce0', accent: '#c3d6dd', type: 'tile' },
  { name: '阳光小草地', bg: '#c6dfb1', shellBorder: '#9fc185', cell: '#e3f1d6', border: '#b5d29c', accent: '#a8ca8d', type: 'grass' }
];

class BoardRenderer {
  constructor(sprites) {
    this.sprites = sprites;
  }

  getBreed(lvl, idx) {
    const n = lvl.nodes[idx];
    return n.straight ? BREEDS[9] : BREEDS[(idx + (lvl.breedOffset || 0)) % 9];
  }

  getGeo(lvl, boardRect) {
    const pad = 12;
    const cell = (boardRect.size - pad * 2) / Math.max(lvl.rows, lvl.cols);
    const ox = boardRect.x + (boardRect.size - cell * lvl.cols) / 2;
    const oy = boardRect.y + (boardRect.size - cell * lvl.rows) / 2;
    return { cell, ox, oy };
  }

  render(ctx, core, boardRect, tick) {
    const lvl = core.level;
    if (!lvl) return;
    const room = ROOMS[lvl.roomTheme || 0] || ROOMS[0];
    const geo = this.getGeo(lvl, boardRect);

    this._drawBoardShell(ctx, boardRect, room);
    this._drawTiles(ctx, core, lvl, room, geo, tick);
    this._drawPortals(ctx, lvl, geo, tick);
    this._drawDeadIslands(ctx, core, geo, tick);
    this._drawCats(ctx, core, lvl, geo, tick);
  }

  _drawBoardShell(ctx, boardRect, room) {
    ctx.save();
    // Soft drop shadow
    ctx.fillStyle = 'rgba(92, 59, 40, 0.10)';
    roundRectPath(ctx, boardRect.x, boardRect.y + 6, boardRect.size, boardRect.size, 22);
    ctx.fill();

    // Main board background
    ctx.fillStyle = room.bg;
    roundRectPath(ctx, boardRect.x, boardRect.y, boardRect.size, boardRect.size, 22);
    ctx.fill();

    // Subtle procedural room texture clipped inside shell
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = room.accent;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    if (room.type === 'wood') {
      for (let y = boardRect.y + 22; y < boardRect.y + boardRect.size; y += 26) {
        ctx.beginPath();
        ctx.moveTo(boardRect.x, y);
        ctx.lineTo(boardRect.x + boardRect.size, y);
        ctx.stroke();
      }
    } else if (room.type === 'tatami') {
      for (let y = boardRect.y + 8; y < boardRect.y + boardRect.size; y += 10) {
        ctx.beginPath();
        ctx.moveTo(boardRect.x, y);
        ctx.lineTo(boardRect.x + boardRect.size, y);
        ctx.stroke();
      }
    } else if (room.type === 'tile') {
      for (let x = boardRect.x + 28; x < boardRect.x + boardRect.size; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, boardRect.y);
        ctx.lineTo(x, boardRect.y + boardRect.size);
        ctx.stroke();
      }
      for (let y = boardRect.y + 28; y < boardRect.y + boardRect.size; y += 28) {
        ctx.beginPath();
        ctx.moveTo(boardRect.x, y);
        ctx.lineTo(boardRect.x + boardRect.size, y);
        ctx.stroke();
      }
    } else if (room.type === 'grass') {
      ctx.fillStyle = room.accent;
      for (let i = 0; i < 18; i++) {
        const gx = boardRect.x + ((i * 67) % Math.max(1, Math.floor(boardRect.size - 20))) + 10;
        const gy = boardRect.y + ((i * 97) % Math.max(1, Math.floor(boardRect.size - 20))) + 10;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 3, gy - 7);
        ctx.lineTo(gx + 1, gy - 2);
        ctx.lineTo(gx + 4, gy - 8);
        ctx.lineTo(gx + 3, gy);
        ctx.fill();
      }
    }
    ctx.restore();

    // Outer border
    ctx.strokeStyle = room.shellBorder;
    ctx.lineWidth = 2;
    roundRectPath(ctx, boardRect.x, boardRect.y, boardRect.size, boardRect.size, 22);
    ctx.stroke();
    ctx.restore();
  }

  _drawTiles(ctx, core, lvl, room, geo, tick) {
    const { cell, ox, oy } = geo;
    const yarn = this.sprites.prop_yarn;
    const fish = this.sprites.prop_fish;

    for (let r = 0; r < lvl.rows; r++) {
      for (let c = 0; c < lvl.cols; c++) {
        // 异形棋盘：voids 格子完全镂空不绘制底格
        if (core.isVoid(r, c)) continue;

        const x = ox + c * cell + 3;
        const y = oy + r * cell + 3;
        const s = cell - 6;

        ctx.fillStyle = room.cell;
        roundRectPath(ctx, x, y, s, s, 10);
        ctx.fill();
        ctx.strokeStyle = room.border;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 障碍格：毛线球
        if (core.isWall(r, c)) {
          if (yarn && yarn.complete && yarn.width > 0) {
            ctx.drawImage(yarn, x + 2, y + 2, s - 4, s - 4);
          } else {
            ctx.fillStyle = '#e07a5f';
            ctx.beginPath();
            ctx.arc(x + s / 2, y + s / 2, s * 0.34, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }

        // 小鱼干方向格
        const arrow = core.getArrow(r, c);
        if (arrow) {
          const cx = x + s / 2;
          const cy = y + s / 2;
          if (fish && fish.complete && fish.width > 0) {
            ctx.save();
            ctx.globalAlpha = 0.85;
            ctx.drawImage(fish, x + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72);
            ctx.restore();
          }
          this._drawVectorArrow(ctx, cx, cy, s * 0.28, arrow.dir, tick);
        }
      }
    }
  }

  _drawVectorArrow(ctx, cx, cy, r, dir, tick) {
    const angleMap = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 };
    const ang = angleMap[dir] || 0;
    const pulse = 1 + Math.sin(tick * 0.08) * 0.06;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.scale(pulse, pulse);

    // Arrow badge circle
    ctx.fillStyle = 'rgba(255, 251, 240, 0.86)';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp arrow chevron
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, 0);
    ctx.lineTo(r * 0.38, 0);
    ctx.moveTo(r * 0.08, -r * 0.34);
    ctx.lineTo(r * 0.42, 0);
    ctx.lineTo(r * 0.08, r * 0.34);
    ctx.stroke();
    ctx.restore();
  }

  _drawPortals(ctx, lvl, geo, tick) {
    const portals = lvl.portals || [];
    if (!portals.length) return;
    const { cell, ox, oy } = geo;

    portals.forEach((pair, pIdx) => {
      const ax = ox + (pair.a[1] + 0.5) * cell;
      const ay = oy + (pair.a[0] + 0.5) * cell;
      const bx = ox + (pair.b[1] + 0.5) * cell;
      const by = oy + (pair.b[0] + 0.5) * cell;

      // 淡紫色虚线连接两个隧道口
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 114, 207, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -tick * 0.4;
      ctx.beginPath();
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2 - cell * 0.18;
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(mx, my, bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 两个隧道口的漩涡底纹
      [pair.a, pair.b].forEach(([pr, pc]) => {
        const px = ox + (pc + 0.5) * cell;
        const py = oy + (pr + 0.5) * cell;
        const rad = cell * 0.36;
        ctx.save();
        ctx.translate(px, py);

        // Soft lavender base
        ctx.fillStyle = 'rgba(181, 148, 224, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();

        // Rotating swirl rings
        ctx.rotate(tick * 0.04 + pIdx);
        ctx.strokeStyle = '#8b5cf6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.82, 0, Math.PI * 1.35);
        ctx.stroke();

        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.5, Math.PI * 0.5, Math.PI * 1.85);
        ctx.stroke();

        ctx.fillStyle = '#7c3aed';
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    });
  }

  _drawDeadIslands(ctx, core, geo, tick) {
    if (!core.deadIslandCells || !core.deadIslandCells.size) return;
    if (Date.now() > core.deadIslandUntil) return;
    const { cell, ox, oy } = geo;
    const alpha = 0.22 + 0.18 * Math.sin(tick * 0.16);

    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${alpha.toFixed(3)})`;
    ctx.strokeStyle = `rgba(220, 38, 38, ${(alpha + 0.2).toFixed(3)})`;
    ctx.lineWidth = 2;
    core.deadIslandCells.forEach((key) => {
      const [r, c] = key.split(',').map(Number);
      const x = ox + c * cell + 5;
      const y = oy + r * cell + 5;
      const s = cell - 10;
      roundRectPath(ctx, x, y, s, s, 9);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawCats(ctx, core, lvl, geo, tick) {
    const { cell, ox, oy } = geo;
    const strokeW = cell * 0.70;
    const now = Date.now();

    lvl.nodes.forEach((n, idx) => {
      const p = core.paths[idx];
      const breed = this.getBreed(lvl, idx);
      const isSleepy = core.isSleepyLocked(idx);
      const isComplete = !n.mystery && p.length === n.target;
      const isHint = core.highlightedHintNode === idx;
      const isError = core.errorNodeIdx === idx && now < core.errorUntil;

      // 1. 拆分连续身体段（跨猫隧道跳跃时断开，绝不画斜向身体）
      const segments = [];
      let curSeg = [p[0]];
      for (let k = 1; k < p.length; k++) {
        const prev = p[k - 1];
        const curr = p[k];
        const dist = Math.abs(curr[0] - prev[0]) + Math.abs(curr[1] - prev[1]);
        if (dist === 1) {
          curSeg.push(curr);
        } else {
          segments.push(curSeg);
          curSeg = [curr];
        }
      }
      segments.push(curSeg);

      // 2. 猫屁股 (path[0]) 的摇摆尾巴 + 后爪（纸袋猫在起点画纸袋，不露屁股）
      const [sr, sc] = p[0];
      const sx = ox + (sc + 0.5) * cell;
      const sy = oy + (sr + 0.5) * cell;

      if (!n.mystery) {
        let tailAngle = Math.PI * 0.75;
        if (p.length >= 2) {
          const [nr, nc] = p[1];
          if (Math.abs(nr - sr) + Math.abs(nc - sc) === 1) {
            tailAngle = Math.atan2(sr - nr, sc - nc);
          }
        }
        this._drawTail(ctx, sx, sy, cell, tailAngle, breed, tick, idx, isSleepy);
      }

      // 3. 绘制身体段
      segments.forEach((seg) => {
        if (seg.length < 2) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 深色外描边
        ctx.strokeStyle = breed.outline;
        ctx.lineWidth = strokeW + 5;
        ctx.beginPath();
        seg.forEach(([r, c], k) => {
          const px = ox + (c + 0.5) * cell;
          const py = oy + (r + 0.5) * cell;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // 主毛色
        ctx.strokeStyle = breed.body;
        ctx.lineWidth = strokeW;
        ctx.stroke();

        // 品种花纹（虎斑/三花/奶牛等）
        this._drawBodyMarkings(ctx, seg, geo, strokeW, breed);

        // 傲娇暹罗直线标识
        if (n.straight) {
          this._drawStraightRail(ctx, seg, geo);
        }
        ctx.restore();
      });

      // 后爪（在 path[0] 两侧，非神秘纸袋猫）
      if (!n.mystery && p.length >= 2) {
        const [nr, nc] = p[1];
        if (Math.abs(nr - sr) + Math.abs(nc - sc) === 1) {
          const dirAng = Math.atan2(nr - sr, nc - sc);
          this._drawPaws(ctx, sx, sy, cell, dirAng, breed, true);
        }
      }

      // 纸袋神秘猫：纸袋始终锚定在起点 path[0]
      if (n.mystery) {
        const bag = this.sprites.prop_bag;
        const bagSz = cell * 0.90;
        if (bag && bag.complete && bag.width > 0) {
          ctx.drawImage(bag, sx - bagSz / 2, sy - bagSz / 2, bagSz, bagSz);
        }
      }

      // 4. 猫头 (path[path.length - 1]) + 前爪 + 表情
      const [hr, hc] = p[p.length - 1];
      let hx = ox + (hc + 0.5) * cell;
      let hy = oy + (hr + 0.5) * cell;

      // 冲突轻抖动效（无文字报错）
      if (isError) {
        hx += Math.sin(now * 0.06) * 4.5;
      }

      // 前爪（仅当最后一步不是跨隧道跳跃时绘制，避免斜向前爪）
      if (p.length >= 2) {
        const [pr, pc] = p[p.length - 2];
        if (Math.abs(hr - pr) + Math.abs(hc - pc) === 1) {
          const headAng = Math.atan2(hr - pr, hc - pc);
          this._drawPaws(ctx, hx, hy, cell, headAng, breed, false);
        }
      }

      // 提示聚光高亮圈
      if (isHint) {
        const pulse = cell * (0.48 + Math.sin(tick * 0.14) * 0.05);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(hx, hy, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 傲娇暹罗起点直线标识
      if (n.straight && p.length === 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(94, 67, 52, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx - cell * 0.36, hy);
        ctx.lineTo(hx + cell * 0.36, hy);
        ctx.moveTo(hx, hy - cell * 0.36);
        ctx.lineTo(hx, hy + cell * 0.36);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 猫头立绘（纸袋猫未拉出时已由起点纸袋展示，拉出后伸出猫头）
      if (!(n.mystery && p.length === 1 && !core.won)) {
        const expr = (core.won || isComplete) ? 'happy' : (p.length >= 3 ? 'stretch' : 'idle');
        const sp = this.sprites[`${breed.id}_${expr}`];
        const breath = isSleepy ? (1 + Math.sin(tick * 0.06) * 0.035) : 1;
        const sz = cell * 0.90 * breath;
        if (sp && sp.complete && sp.width > 0) {
          ctx.save();
          if (isSleepy) ctx.globalAlpha = 0.88;
          ctx.drawImage(sp, hx - sz / 2, hy - sz / 2, sz, sz);
          ctx.restore();
        } else {
          ctx.fillStyle = breed.body;
          ctx.strokeStyle = breed.outline;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(hx, hy, cell * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 睡猫闭眼呼吸 + 矢量 Z 气泡
      if (isSleepy && !core.won) {
        this._drawSleepyOverlay(ctx, hx, hy, cell, tick);
      }

      // 长度徽章（无系统 Emoji，完成时画矢量对勾）
      if (!core.won) {
        this._drawLengthBadge(ctx, hx, hy, cell, n, p.length, isComplete, isSleepy);
      }
    });
  }

  _drawTail(ctx, x, y, cell, baseAngle, breed, tick, idx, isSleepy) {
    const wag = isSleepy ? Math.sin(tick * 0.03 + idx) * 0.12 : Math.sin(tick * 0.11 + idx * 1.7) * 0.35;
    const len = cell * 0.44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(baseAngle + wag);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.55, -len * 0.32, len, -len * 0.08);
    ctx.strokeStyle = breed.outline;
    ctx.lineWidth = cell * 0.16 + 3;
    ctx.stroke();
    ctx.strokeStyle = breed.dark;
    ctx.lineWidth = cell * 0.16;
    ctx.stroke();
    ctx.restore();
  }

  _drawPaws(ctx, x, y, cell, angle, breed, isHind) {
    const r = cell * 0.105;
    const side = cell * 0.26;
    const forward = isHind ? -cell * 0.08 : cell * 0.10;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    [-1, 1].forEach((s) => {
      ctx.fillStyle = breed.body;
      ctx.strokeStyle = breed.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(forward, s * side, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawBodyMarkings(ctx, seg, geo, strokeW, breed) {
    const { cell, ox, oy } = geo;
    if (breed.pattern === 'solid') return;
    ctx.save();
    for (let k = 0; k < seg.length - 1; k++) {
      const [r1, c1] = seg[k];
      const [r2, c2] = seg[k + 1];
      const mx = ox + ((c1 + c2) * 0.5 + 0.5) * cell;
      const my = oy + ((r1 + r2) * 0.5 + 0.5) * cell;
      const ang = Math.atan2(r2 - r1, c2 - c1);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      if (breed.pattern === 'tabby') {
        ctx.strokeStyle = breed.dark;
        ctx.lineWidth = Math.max(2.5, strokeW * 0.11);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-cell * 0.12, -strokeW * 0.28);
        ctx.lineTo(-cell * 0.12, strokeW * 0.28);
        ctx.moveTo(cell * 0.12, -strokeW * 0.28);
        ctx.lineTo(cell * 0.12, strokeW * 0.28);
        ctx.stroke();
      } else if (breed.pattern === 'calico') {
        ctx.fillStyle = k % 2 === 0 ? breed.dark : (breed.accent || '#4a3a35');
        ctx.beginPath();
        ctx.ellipse(0, (k % 2 === 0 ? -1 : 1) * strokeW * 0.16, strokeW * 0.22, strokeW * 0.14, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (breed.pattern === 'cow' || breed.pattern === 'spot') {
        ctx.fillStyle = breed.dark;
        ctx.beginPath();
        ctx.arc(0, (k % 2 === 0 ? -1 : 1) * strokeW * 0.14, strokeW * 0.17, 0, Math.PI * 2);
        ctx.fill();
      } else if (breed.pattern === 'siamese' || breed.pattern === 'point') {
        ctx.fillStyle = breed.dark;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.ellipse(0, 0, strokeW * 0.26, strokeW * 0.20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawStraightRail(ctx, seg, geo) {
    const { cell, ox, oy } = geo;
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 67, 52, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    seg.forEach(([r, c], k) => {
      const px = ox + (c + 0.5) * cell;
      const py = oy + (r + 0.5) * cell;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawSleepyOverlay(ctx, hx, hy, cell, tick) {
    ctx.save();
    // Floating vector 'Z' bubbles
    for (let i = 0; i < 2; i++) {
      const phase = ((tick * 0.02 + i * 0.5) % 1);
      const zx = hx + cell * (0.24 + phase * 0.22);
      const zy = hy - cell * (0.18 + phase * 0.38);
      const alpha = Math.sin(phase * Math.PI);
      const sz = cell * (0.11 + phase * 0.06);
      ctx.strokeStyle = `rgba(99, 102, 241, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(zx - sz * 0.5, zy - sz * 0.5);
      ctx.lineTo(zx + sz * 0.5, zy - sz * 0.5);
      ctx.lineTo(zx - sz * 0.5, zy + sz * 0.5);
      ctx.lineTo(zx + sz * 0.5, zy + sz * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawLengthBadge(ctx, hx, hy, cell, node, curLen, isComplete, isSleepy) {
    const bx = hx + cell * 0.28;
    const by = hy + cell * 0.28;
    const br = Math.max(9, cell * 0.17);

    ctx.save();
    ctx.fillStyle = isSleepy ? '#e0e7ff' : (isComplete ? '#10b981' : '#fffdf8');
    ctx.strokeStyle = isSleepy ? '#6366f1' : '#5c3b28';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isComplete) {
      // Crisp vector checkmark (no Emoji/Unicode glyph dependency)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - br * 0.38, by + br * 0.02);
      ctx.lineTo(bx - br * 0.08, by + br * 0.34);
      ctx.lineTo(bx + br * 0.42, by - br * 0.28);
      ctx.stroke();
    } else {
      const lbl = node.mystery
        ? (node.rangeLabel || '?')
        : (curLen === 1 ? String(node.target) : `+${node.target - curLen}`);
      ctx.fillStyle = isSleepy ? '#4338ca' : '#4a2e1b';
      ctx.font = `bold ${Math.max(9, Math.round(br * 1.15))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, bx, by + 0.5);
    }
    ctx.restore();
  }
}

module.exports = {
  BoardRenderer,
  BREEDS,
  ROOMS,
  roundRectPath
};
