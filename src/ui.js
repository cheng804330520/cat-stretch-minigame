// GameUI: 纯 Canvas 2D HUD、矢量图标、选关/图鉴/结算弹窗与安全区热区管理
// 严格零 DOM、零原生 ctx.roundRect、零系统 Emoji

const { BREEDS, ROOMS, roundRectPath } = require('./renderer');

class GameUI {
  constructor(W, H, menuRect, safeBottom) {
    this.W = W;
    this.H = H;
    this.menuRect = menuRect;
    this.safeBottom = safeBottom || 0;

    this.activeModal = null; // null | 'levels' | 'dex'
    this.selectedChapter = 0; // 0..3
    this.toastText = '';
    this.toastUntil = 0;

    // 7 连点标题隐藏开发者模式
    this.devMode = false;
    this.titleTapCount = 0;
    this.titleTapTimer = 0;

    // 动态热区表
    this.hitZones = [];
  }

  showToast(text, dur = 1800) {
    this.toastText = text;
    this.toastUntil = Date.now() + dur;
  }

  computeLayout(core) {
    const headerTop = Math.max(14, this.menuRect.top);
    const headerBottom = Math.max(this.menuRect.bottom + 54, headerTop + 92);
    const bottomReserve = 96 + this.safeBottom;
    const availH = this.H - headerBottom - bottomReserve;
    const boardSize = Math.min(this.W - 28, Math.max(240, availH - 22));
    const boardX = (this.W - boardSize) / 2;
    const boardY = headerBottom + Math.max(26, (availH - boardSize) / 2);

    const lvl = core.level;
    const pad = 12;
    const cell = (boardSize - pad * 2) / Math.max(lvl.rows, lvl.cols);
    const ox = boardX + (boardSize - cell * lvl.cols) / 2;
    const oy = boardY + (boardSize - cell * lvl.rows) / 2;
    return { W: this.W, H: this.H, headerTop, headerBottom, boardX, boardY, boardSize, cell, ox, oy };
  }

  _regZone(id, x, y, w, h, payload) {
    this.hitZones.push({ id, x, y, w, h, payload });
  }

  hitTest(x, y) {
    for (let i = this.hitZones.length - 1; i >= 0; i--) {
      const z = this.hitZones[i];
      if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
    }
    return null;
  }

  handleTitleTap() {
    const now = Date.now();
    if (now - this.titleTapTimer > 2200) this.titleTapCount = 0;
    this.titleTapTimer = now;
    this.titleTapCount += 1;
    if (this.titleTapCount >= 7) {
      this.titleTapCount = 0;
      this.devMode = !this.devMode;
      this.showToast(this.devMode ? '已开启开发者跳关模式' : '已关闭开发者模式', 2000);
      return true;
    }
    return false;
  }

  render(ctx, core, renderer, audio, totalLevels, layout) {
    this.hitZones = [];
    this._renderHeader(ctx, core, audio, layout);
    this._renderBottomBar(ctx, core, totalLevels, layout);

    if (this.activeModal === 'levels') {
      this._renderLevelModal(ctx, core, totalLevels);
    } else if (this.activeModal === 'dex') {
      this._renderDexModal(ctx, core, renderer);
    } else if (core.won && renderer.winModalReady) {
      this._renderWinModal(ctx, core, layout);
    }

    this._renderToast(ctx, layout);
  }

  _renderHeader(ctx, core, audio, layout) {
    const lvl = core.level;
    const topY = layout.headerTop;
    const leftX = 16;

    // 标题（左对齐，避开微信右上角胶囊）
    ctx.save();
    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleY = topY + this.menuRect.height / 2;
    ctx.fillText(this.devMode ? '拉长猫猫 [DEV]' : '拉长猫猫', leftX, titleY);
    this._regZone('title', leftX, topY - 4, 150, 38);

    // 关卡名 + 标签
    const row2Y = this.menuRect.bottom + 18;
    ctx.fillStyle = '#7a5438';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(lvl.title, leftX, row2Y);

    if (lvl.tag) {
      const tagX = leftX + ctx.measureText(lvl.title).width + 8;
      const tagW = Math.max(54, lvl.tag.length * 11 + 14);
      ctx.fillStyle = '#fde7c8';
      roundRectPath(ctx, tagX, row2Y - 10, tagW, 20, 10);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lvl.tag, tagX + tagW / 2, row2Y + 0.5);
    }

    // 进度 + 3 颗矢量星
    const row3Y = row2Y + 23;
    const prog = core.getProgress();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8c674a';
    ctx.font = '12px sans-serif';
    ctx.fillText(`进度 ${prog.filled}/${prog.total}`, leftX, row3Y);

    const stars = core.getStarCount();
    const starBaseX = leftX + 78;
    for (let i = 0; i < 3; i++) {
      this._drawVectorStar(ctx, starBaseX + i * 16, row3Y - 0.5, 6.2, i < stars ? '#f59e0b' : '#dfd2be');
    }

    // 右侧功能胶囊排（在微信胶囊下方，零遮挡）：声音、选关、每日、图鉴
    const pillH = 26;
    const pillY = row2Y + 6;
    const pills = [
      { id: 'dex', label: '图鉴', w: 46, active: this.activeModal === 'dex' },
      { id: 'daily', label: core.mode === 'daily' ? '主线' : '每日', w: 46, active: core.mode === 'daily' },
      { id: 'levels', label: '选关', w: 46, active: this.activeModal === 'levels' },
      { id: 'sound', label: '', w: 30, active: audio.enabled, icon: 'sound' }
    ];
    let curRight = this.W - 14;
    pills.forEach(p => {
      const px = curRight - p.w;
      ctx.fillStyle = p.active ? '#e88b3a' : '#fffbf2';
      roundRectPath(ctx, px, pillY, p.w, pillH, 13);
      ctx.fill();
      ctx.strokeStyle = p.active ? '#c96f22' : '#e2cba5';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (p.icon === 'sound') {
        this._drawSpeakerIcon(ctx, px + p.w / 2, pillY + pillH / 2, audio.enabled, p.active ? '#ffffff' : '#7a5438');
      } else {
        ctx.fillStyle = p.active ? '#ffffff' : '#5c361e';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, px + p.w / 2, pillY + pillH / 2 + 0.5);
      }
      this._regZone(p.id, px, pillY, p.w, pillH);
      curRight = px - 6;
    });
    ctx.restore();
  }

  _renderBottomBar(ctx, core, totalLevels, layout) {
    const btnY = layout.boardY + layout.boardSize + 24;
    const gap = 8;
    const btnW = (layout.boardSize - gap * 3) / 4;
    const btnH = 46;
    const canNext = core.canGoNext(core.levelIdx, totalLevels, this.devMode);
    const isHintReady = core.highlightedHintNode !== -1;

    const btns = [
      { id: 'undo', label: '撤销', icon: 'undo', disabled: core.history.length === 0 || core.won },
      { id: 'reset', label: '重开', icon: 'reset', disabled: core.won },
      {
        id: 'hint',
        label: isHintReady ? '填满' : `提示(${core.freeHintsLeft})`,
        icon: 'hint',
        highlight: isHintReady,
        disabled: core.won
      },
      {
        id: 'next',
        label: core.mode === 'daily' ? '回主线' : '下一关',
        icon: canNext ? 'next' : 'lock',
        disabled: !canNext && core.mode === 'main'
      }
    ];

    btns.forEach((b, i) => {
      const bx = layout.boardX + i * (btnW + gap);
      ctx.save();
      // 3D 按钮底托
      ctx.fillStyle = b.highlight ? '#c96f22' : (b.disabled ? '#d8ccb8' : '#dfcaaa');
      roundRectPath(ctx, bx, btnY + 3, btnW, btnH, 13);
      ctx.fill();

      // 按钮主面
      ctx.fillStyle = b.highlight ? '#f59e0b' : (b.disabled ? '#f0e7d8' : '#fffcf5');
      roundRectPath(ctx, bx, btnY, btnW, btnH, 13);
      ctx.fill();
      ctx.strokeStyle = b.highlight ? '#d97706' : '#e2cba5';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const fg = b.highlight ? '#ffffff' : (b.disabled ? '#a79582' : '#5c361e');
      this._drawBtnIcon(ctx, b.icon, bx + btnW / 2, btnY + 15, fg);
      ctx.fillStyle = fg;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, bx + btnW / 2, btnY + 34);
      ctx.restore();

      this._regZone(b.id, bx, btnY, btnW, btnH, { disabled: b.disabled });
    });
  }

  _renderLevelModal(ctx, core, totalLevels) {
    this._drawModalBackdrop(ctx);
    const mw = Math.min(this.W - 28, 356);
    const mh = Math.min(this.H - 120, 480);
    const mx = (this.W - mw) / 2;
    const my = (this.H - mh) / 2;

    this._drawModalShell(ctx, mx, my, mw, mh, `选择关卡（共 ${totalLevels} 关）`);

    // 4 章节标签
    const tabY = my + 52;
    const tabGap = 6;
    const tabW = (mw - 28 - tabGap * 3) / 4;
    const chNames = ['木地板', '榻榻米', '小瓷砖', '小草地'];
    chNames.forEach((name, idx) => {
      const tx = mx + 14 + idx * (tabW + tabGap);
      const active = this.selectedChapter === idx;
      ctx.fillStyle = active ? '#e88b3a' : '#f4e7d3';
      roundRectPath(ctx, tx, tabY, tabW, 28, 10);
      ctx.fill();
      ctx.fillStyle = active ? '#ffffff' : '#6e472b';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, tx + tabW / 2, tabY + 14.5);
      this._regZone('chapter_tab', tx, tabY, tabW, 28, { chapter: idx });
    });

    // 30 关 5x6 网格
    const cols = 5, rows = 6;
    const gridX = mx + 16, gridY = tabY + 40;
    const gridW = mw - 32, gridH = mh - (gridY - my) - 18;
    const gap = 8;
    const cw = (gridW - gap * (cols - 1)) / cols;
    const ch = (gridH - gap * (rows - 1)) / rows;
    const baseIdx = this.selectedChapter * 30;

    for (let i = 0; i < 30; i++) {
      const lvlIdx = baseIdx + i;
      if (lvlIdx >= totalLevels) break;
      const r = Math.floor(i / cols), c = i % cols;
      const cx = gridX + c * (cw + gap);
      const cy = gridY + r * (ch + gap);
      const unlocked = core.isLevelUnlocked(lvlIdx, this.devMode);
      const isCur = core.mode === 'main' && core.levelIdx === lvlIdx;
      const stars = core.levelStars[lvlIdx + 1] || 0;

      ctx.fillStyle = isCur ? '#fde7c8' : (unlocked ? '#fffdf8' : '#efe6d8');
      roundRectPath(ctx, cx, cy, cw, ch, 10);
      ctx.fill();
      ctx.strokeStyle = isCur ? '#e88b3a' : '#e0c9a6';
      ctx.lineWidth = isCur ? 2 : 1;
      ctx.stroke();

      if (unlocked) {
        ctx.fillStyle = '#4a2e1b';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(lvlIdx + 1), cx + cw / 2, cy + ch * 0.42);
        for (let s = 0; s < 3; s++) {
          this._drawVectorStar(ctx, cx + cw / 2 + (s - 1) * 11, cy + ch * 0.77, 4, s < stars ? '#f59e0b' : '#e2d6c3');
        }
        this._regZone('pick_level', cx, cy, cw, ch, { idx: lvlIdx });
      } else {
        this._drawLockIcon(ctx, cx + cw / 2, cy + ch / 2, '#b5a38e');
      }
    }
  }

  _renderDexModal(ctx, core, renderer) {
    this._drawModalBackdrop(ctx);
    const mw = Math.min(this.W - 28, 356);
    const mh = Math.min(this.H - 110, 510);
    const mx = (this.W - mw) / 2;
    const my = (this.H - mh) / 2;

    this._drawModalShell(ctx, mx, my, mw, mh, `猫咪图鉴 (${core.unlockedBreeds.size}/${BREEDS.length})`);

    const cols = 2, rows = 5;
    const gridX = mx + 14, gridY = my + 52;
    const gridW = mw - 28, gridH = mh - 68;
    const gap = 8;
    const cw = (gridW - gap) / cols;
    const ch = (gridH - gap * (rows - 1)) / rows;

    BREEDS.forEach((b, idx) => {
      const r = Math.floor(idx / cols), c = idx % cols;
      const cx = gridX + c * (cw + gap);
      const cy = gridY + r * (ch + gap);
      const unlocked = core.unlockedBreeds.has(idx) || this.devMode;

      ctx.fillStyle = unlocked ? '#fffdf8' : '#efe6d8';
      roundRectPath(ctx, cx, cy, cw, ch, 12);
      ctx.fill();
      ctx.strokeStyle = '#e0c9a6';
      ctx.lineWidth = 1;
      ctx.stroke();

      const imgSz = Math.min(ch - 12, 54);
      const sp = renderer.sprites[`${b.id}_happy`];
      if (unlocked && sp && sp.complete) {
        ctx.drawImage(sp, cx + 8, cy + (ch - imgSz) / 2, imgSz, imgSz);
      } else {
        ctx.fillStyle = '#e2d5c1';
        ctx.beginPath();
        ctx.arc(cx + 8 + imgSz / 2, cy + ch / 2, imgSz * 0.42, 0, Math.PI * 2);
        ctx.fill();
        this._drawLockIcon(ctx, cx + 8 + imgSz / 2, cy + ch / 2, '#9e8b76');
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = unlocked ? '#4a2e1b' : '#9e8b76';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(unlocked ? b.name : '未解锁猫咪', cx + imgSz + 14, cy + ch * 0.38);
      ctx.fillStyle = '#8c674a';
      ctx.font = '11px sans-serif';
      ctx.fillText(unlocked ? b.trait : '继续通关解锁', cx + imgSz + 14, cy + ch * 0.68);
    });
  }

  _renderWinModal(ctx, core, layout) {
    this._drawModalBackdrop(ctx);
    const mw = Math.min(this.W - 44, 326);
    const mh = 258;
    const mx = (this.W - mw) / 2;
    const my = (this.H - mh) / 2;

    ctx.save();
    ctx.fillStyle = '#fffaf0';
    roundRectPath(ctx, mx, my, mw, mh, 22);
    ctx.fill();
    ctx.strokeStyle = '#e4c79c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3 颗大矢量星
    const stars = core.getStarCount();
    for (let i = 0; i < 3; i++) {
      const sy = my + (i === 1 ? 38 : 44);
      this._drawVectorStar(ctx, mx + mw / 2 + (i - 1) * 44, sy, i === 1 ? 18 : 14, i < stars ? '#f59e0b' : '#e2d6c3');
    }

    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('房间 100% 铺满啦！', mx + mw / 2, my + 84);

    // 猫咪日记自动换行
    const diary = core.level.diary || '“全员无缝铺满房间，今晚加餐双倍小鱼干！”';
    ctx.fillStyle = '#7c563a';
    ctx.font = '13px sans-serif';
    this._drawWrappedText(ctx, diary, mx + mw / 2, my + 122, mw - 44, 20);

    // 底部双按钮：分享 + 下一关
    const bw = (mw - 42) / 2;
    const by = my + mh - 62;
    ctx.fillStyle = '#f5e8d4';
    roundRectPath(ctx, mx + 16, by, bw, 44, 14);
    ctx.fill();
    ctx.fillStyle = '#6e472b';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('分享给好友', mx + 16 + bw / 2, by + 22.5);
    this._regZone('win_share', mx + 16, by, bw, 44);

    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, mx + 26 + bw, by, bw, 44, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(core.mode === 'daily' ? '返回主线' : '下一关', mx + 26 + bw + bw / 2, by + 22.5);
    this._regZone('win_next', mx + 26 + bw, by, bw, 44);
    ctx.restore();
  }

  _drawModalBackdrop(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(42, 26, 15, 0.45)';
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.restore();
    this._regZone('modal_bg', 0, 0, this.W, this.H);
  }

  _drawModalShell(ctx, mx, my, mw, mh, title) {
    ctx.save();
    ctx.fillStyle = '#fff9ee';
    roundRectPath(ctx, mx, my, mw, mh, 20);
    ctx.fill();
    ctx.strokeStyle = '#e4c79c';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, mx + mw / 2, my + 26);

    // 右上角纯矢量关闭按钮 X
    const cx = mx + mw - 24, cy = my + 24;
    ctx.fillStyle = '#f2e3cc';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7c5436';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 4.5, cy - 4.5); ctx.lineTo(cx + 4.5, cy + 4.5);
    ctx.moveTo(cx + 4.5, cy - 4.5); ctx.lineTo(cx - 4.5, cy + 4.5);
    ctx.stroke();
    ctx.restore();

    this._regZone('modal_card', mx, my, mw, mh);
    this._regZone('modal_close', cx - 18, cy - 18, 36, 36);
  }

  _renderToast(ctx, layout) {
    if (!this.toastText || Date.now() > this.toastUntil) return;
    ctx.save();
    ctx.font = 'bold 12px sans-serif';
    const tw = Math.min(this.W - 40, ctx.measureText(this.toastText).width + 32);
    const tx = (this.W - tw) / 2;
    const ty = layout.boardY + layout.boardSize - 40;
    ctx.fillStyle = 'rgba(74, 46, 27, 0.88)';
    roundRectPath(ctx, tx, ty, tw, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#fffdf8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.toastText, this.W / 2, ty + 15.5);
    ctx.restore();
  }

  _drawWrappedText(ctx, text, cx, y, maxW, lineH) {
    let line = '';
    let curY = y;
    for (let i = 0; i < text.length; i++) {
      const test = line + text[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cx, curY);
        line = text[i];
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, curY);
  }

  // ===== 纯 Canvas 2D 矢量图标（零 Emoji） =====
  _drawVectorStar(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.46;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawSpeakerIcon(ctx, cx, cy, enabled, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 3);
    ctx.lineTo(cx - 2, cy - 3);
    ctx.lineTo(cx + 2, cy - 6);
    ctx.lineTo(cx + 2, cy + 6);
    ctx.lineTo(cx - 2, cy + 3);
    ctx.lineTo(cx - 6, cy + 3);
    ctx.closePath();
    ctx.fill();
    if (enabled) {
      ctx.beginPath();
      ctx.arc(cx + 3, cy, 4, -0.7, 0.7);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 3.5); ctx.lineTo(cx + 8.5, cy + 3.5);
      ctx.moveTo(cx + 8.5, cy - 3.5); ctx.lineTo(cx + 4, cy + 3.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawLockIcon(ctx, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 4.2, Math.PI, 0);
    ctx.stroke();
    roundRectPath(ctx, cx - 5.5, cy - 2.5, 11, 8.5, 2.2);
    ctx.fill();
    ctx.restore();
  }

  _drawBtnIcon(ctx, icon, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (icon === 'undo') {
      ctx.beginPath();
      ctx.arc(cx + 1, cy + 1, 6, -Math.PI * 0.85, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 2); ctx.lineTo(cx - 4, cy - 6); ctx.lineTo(cx - 2, cy - 1);
      ctx.stroke();
    } else if (icon === 'reset') {
      ctx.beginPath();
      ctx.arc(cx, cy, 6, -Math.PI * 0.4, Math.PI * 1.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 7); ctx.lineTo(cx + 6, cy - 5); ctx.lineTo(cx + 3, cy - 2);
      ctx.stroke();
    } else if (icon === 'hint') {
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2.5, cy + 5.5); ctx.lineTo(cx + 2.5, cy + 5.5);
      ctx.stroke();
    } else if (icon === 'next') {
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx + 1, cy - 4.5); ctx.lineTo(cx + 5.5, cy); ctx.lineTo(cx + 1, cy + 4.5);
      ctx.stroke();
    } else if (icon === 'lock') {
      this._drawLockIcon(ctx, cx, cy, color);
    }
    ctx.restore();
  }
}

module.exports = GameUI;
