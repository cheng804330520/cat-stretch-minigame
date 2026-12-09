// src/ui.js: 纯 Canvas 2D UI 渲染与点击热区管理（零 DOM、零 roundRect、零系统 Emoji）
const { BREEDS, ROOMS, roundRectPath } = require('./renderer');

class UIManager {
  constructor(safeLayout, sprites, actions) {
    this.layout = safeLayout;
    this.sprites = sprites;
    this.actions = actions || {};
    this.modal = null; // null | 'levels' | 'dex' | 'win'
    this.chapterTab = 0; // 0..3
    this.hitRegions = [];
    this.toastText = '';
    this.toastUntil = 0;
    this.winInfo = null;

    this._computeGeometry();
  }

  _computeGeometry() {
    const { W, H, capsuleBottom, safeBottom } = this.layout;
    const hudBottom = capsuleBottom + 84;
    const bottomBarH = 54;
    const bottomReserved = bottomBarH + safeBottom + 24;
    const availH = Math.max(220, H - hudBottom - bottomReserved);
    const boardSize = Math.min(W - 28, availH);
    const boardX = (W - boardSize) / 2;
    const boardY = hudBottom + (availH - boardSize) / 2;

    this.boardRect = { x: boardX, y: boardY, size: boardSize };
    this.hudBottom = hudBottom;
    this.bottomBarY = Math.min(H - safeBottom - bottomBarH - 8, boardY + boardSize + 18);
    this.bottomBarH = bottomBarH;
  }

  showToast(text, durationMs = 1600) {
    this.toastText = text;
    this.toastUntil = Date.now() + durationMs;
  }

  openModal(name, data) {
    this.modal = name;
    if (name === 'win') this.winInfo = data || null;
  }

  closeModal() {
    this.modal = null;
  }

  handleTap(x, y) {
    // Check in reverse draw order (top-most hit regions first)
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (r.onTap) r.onTap();
        return true;
      }
    }
    return false;
  }

  _addHit(x, y, w, h, onTap) {
    this.hitRegions.push({ x, y, w, h, onTap });
  }

  render(ctx, core, levels, tick) {
    this.hitRegions = [];
    this._drawTopHUD(ctx, core, levels);
    this._drawBottomBar(ctx, core);

    if (this.modal === 'levels') {
      this._drawLevelSelectModal(ctx, core, levels);
    } else if (this.modal === 'dex') {
      this._drawCatDexModal(ctx, core);
    } else if (this.modal === 'win' || core.won) {
      this._drawWinModal(ctx, core);
    }

    this._drawToast(ctx);
  }

  // ===== 顶部安全区 HUD（避让微信胶囊与刘海屏） =====
  _drawTopHUD(ctx, core, levels) {
    const { W, capsuleTop, capsuleBottom, capsuleLeft, capsuleHeight } = this.layout;
    const lvl = core.level;
    const titleY = capsuleTop + capsuleHeight / 2;

    // 标题行：严格位于胶囊左侧安全区
    ctx.save();
    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleText = core.isDailyMode ? '拉长猫猫 · 每日挑战' : '拉长猫猫';
    ctx.fillText(titleText, 16, titleY);

    // 副标题胶囊（关卡名）
    const subY = capsuleBottom + 14;
    ctx.fillStyle = '#8c674a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(lvl ? lvl.title : '', 16, subY);

    if (lvl && lvl.tag) {
      const tw = ctx.measureText(lvl.title).width;
      const tagX = 24 + tw;
      if (tagX + 68 < W - 16) {
        const tagW = Math.max(52, ctx.measureText(lvl.tag).width + 14);
        ctx.fillStyle = '#fde68a';
        roundRectPath(ctx, tagX, subY - 10, tagW, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lvl.tag, tagX + tagW / 2, subY + 0.5);
      }
    }

    // 第二行：左侧进度与星级 + 右侧功能入口（选关 / 每日 / 图鉴）
    const rowY = capsuleBottom + 32;
    const rowH = 34;

    // 进度 + 星级胶囊
    const prog = core.getProgress();
    const stars = core.getStarCount();
    const progW = Math.min(156, W * 0.42);
    ctx.fillStyle = '#fffcf7';
    ctx.strokeStyle = '#e4cfa9';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, 16, rowY, progW, rowH, 17);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5c361e';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${prog.filled}/${prog.total}`, 26, rowY + rowH / 2);

    // 3 颗矢量星（无倒计时）
    const starStartX = 16 + progW - 50;
    for (let i = 0; i < 3; i++) {
      this._drawStar(ctx, starStartX + i * 16, rowY + rowH / 2, 6.5, i < stars);
    }

    // 右侧 3 个功能入口按钮
    const navItems = [
      { key: 'levels', label: '选关', icon: 'grid', onTap: () => {
        this.chapterTab = Math.max(0, Math.min(3, (core.level.chapter || 1) - 1));
        this.openModal('levels');
      }},
      { key: 'daily', label: core.isDailyMode ? '主线' : '每日', icon: 'calendar', onTap: () => {
        if (this.actions.onToggleDaily) this.actions.onToggleDaily();
      }},
      { key: 'dex', label: '图鉴', icon: 'book', onTap: () => this.openModal('dex') }
    ];

    const btnGap = 6;
    const rightSpace = W - 16 - (16 + progW + 8);
    const navW = Math.min(62, (rightSpace - btnGap * 2) / 3);
    const navStartX = W - 16 - (navW * 3 + btnGap * 2);

    navItems.forEach((item, idx) => {
      const bx = navStartX + idx * (navW + btnGap);
      ctx.fillStyle = (item.key === 'daily' && core.isDailyMode) ? '#fef3c7' : '#fffcf7';
      ctx.strokeStyle = (item.key === 'daily' && core.isDailyMode) ? '#f59e0b' : '#e4cfa9';
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, bx, rowY, navW, rowH, 12);
      ctx.fill();
      ctx.stroke();

      this._drawIcon(ctx, item.icon, bx + 14, rowY + rowH / 2, 6.5, '#6b4423');
      ctx.fillStyle = '#5c361e';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, bx + 25, rowY + rowH / 2 + 0.5);

      if (!this.modal && !core.won) {
        this._addHit(bx, rowY, navW, rowH, item.onTap);
      }
    });

    ctx.restore();
  }

  // ===== 底部操作栏（纯矢量图标） =====
  _drawBottomBar(ctx, core) {
    const { x, size } = this.boardRect;
    const y = this.bottomBarY;
    const h = this.bottomBarH;
    const gap = 8;
    const bw = (size - gap * 3) / 4;

    const hintSub = core.highlightedHintNode !== -1
      ? '填满'
      : (core.freeHintsLeft > 0 ? `提示(${core.freeHintsLeft})` : '提示');

    const buttons = [
      { label: '撤销', icon: 'undo', onTap: () => core.undo() },
      { label: '重开', icon: 'reset', onTap: () => core.reset() },
      { label: hintSub, icon: 'hint', highlight: core.highlightedHintNode !== -1, onTap: () => {
        if (this.actions.onHint) this.actions.onHint();
      }},
      { label: core.isDailyMode ? '回主线' : '下一关', icon: 'next', onTap: () => {
        if (this.actions.onNextLevel) this.actions.onNextLevel();
      }}
    ];

    ctx.save();
    buttons.forEach((b, i) => {
      const bx = x + i * (bw + gap);
      ctx.fillStyle = b.highlight ? '#fef3c7' : '#fffcf7';
      ctx.strokeStyle = b.highlight ? '#f59e0b' : '#e4cfa9';
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, bx, y, bw, h, 14);
      ctx.fill();
      ctx.stroke();

      this._drawIcon(ctx, b.icon, bx + bw / 2, y + 18, 8.5, b.highlight ? '#b45309' : '#5c361e');
      ctx.fillStyle = b.highlight ? '#92400e' : '#5c361e';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, bx + bw / 2, y + 39);

      if (!this.modal && !core.won) {
        this._addHit(bx, y, bw, h, b.onTap);
      }
    });
    ctx.restore();
  }

  // ===== 选关弹窗（4 章 120 关） =====
  _drawLevelSelectModal(ctx, core, levels) {
    const { W, H, capsuleBottom, safeBottom } = this.layout;
    ctx.save();
    ctx.fillStyle = 'rgba(42, 26, 16, 0.55)';
    ctx.fillRect(0, 0, W, H);

    const mx = 16;
    const my = Math.max(capsuleBottom + 12, 68);
    const mw = W - 32;
    const mh = Math.min(H - my - safeBottom - 16, 520);

    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#d9be98';
    ctx.lineWidth = 2;
    roundRectPath(ctx, mx, my, mw, mh, 20);
    ctx.fill();
    ctx.stroke();

    // 标题 & 关闭按钮
    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('选择关卡（共 120 关）', mx + 18, my + 28);

    const closeX = mx + mw - 36;
    const closeY = my + 12;
    this._drawCloseBtn(ctx, closeX, closeY, 28);
    this._addHit(closeX - 4, closeY - 4, 36, 36, () => this.closeModal());

    // 4 个章节分页标签
    const tabY = my + 52;
    const tabGap = 6;
    const tabW = (mw - 32 - tabGap * 3) / 4;
    const chapterLabels = ['第1章 木地板', '第2章 榻榻米', '第3章 小瓷砖', '第4章 小草地'];

    chapterLabels.forEach((lbl, idx) => {
      const tx = mx + 16 + idx * (tabW + tabGap);
      const active = this.chapterTab === idx;
      ctx.fillStyle = active ? '#f59e0b' : '#f4eadb';
      roundRectPath(ctx, tx, tabY, tabW, 30, 10);
      ctx.fill();
      ctx.fillStyle = active ? '#ffffff' : '#6b4423';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, tx + tabW / 2, tabY + 15);
      this._addHit(tx, tabY, tabW, 30, () => { this.chapterTab = idx; });
    });

    // 5x6 网格展示当前章 30 关
    const gridX = mx + 16;
    const gridY = tabY + 42;
    const gridW = mw - 32;
    const gridH = mh - (gridY - my) - 18;
    const cols = 5;
    const rows = 6;
    const gap = 8;
    const cw = (gridW - gap * (cols - 1)) / cols;
    const ch = (gridH - gap * (rows - 1)) / rows;
    const unlockedMax = core.getUnlockedCount(levels.length);
    const startIdx = this.chapterTab * 30;

    for (let i = 0; i < 30; i++) {
      const lvlIdx = startIdx + i;
      const lvl = levels[lvlIdx];
      if (!lvl) continue;
      const r = Math.floor(i / cols);
      const c = i % cols;
      const cx = gridX + c * (cw + gap);
      const cy = gridY + r * (ch + gap);

      const isUnlocked = lvl.id <= unlockedMax;
      const stars = core.getLevelStars(lvl.id);
      const isCurrent = !core.isDailyMode && core.level && core.level.id === lvl.id;

      ctx.fillStyle = isCurrent ? '#fef3c7' : (isUnlocked ? '#ffffff' : '#efe7dc');
      ctx.strokeStyle = isCurrent ? '#f59e0b' : (isUnlocked ? '#e4cfa9' : '#d6c8b6');
      ctx.lineWidth = isCurrent ? 2 : 1.2;
      roundRectPath(ctx, cx, cy, cw, ch, 10);
      ctx.fill();
      ctx.stroke();

      if (isUnlocked) {
        ctx.fillStyle = '#4a2e1b';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(lvl.id), cx + cw / 2, cy + ch * 0.38);

        for (let s = 0; s < 3; s++) {
          this._drawStar(ctx, cx + cw / 2 + (s - 1) * 11, cy + ch * 0.74, 4.2, s < stars);
        }

        this._addHit(cx, cy, cw, ch, () => {
          this.closeModal();
          if (this.actions.onSelectLevel) this.actions.onSelectLevel(lvlIdx);
        });
      } else {
        this._drawIcon(ctx, 'lock', cx + cw / 2, cy + ch / 2, 7.5, '#a89582');
      }
    }

    ctx.restore();
  }

  // ===== 猫咪图鉴弹窗（10 品种） =====
  _drawCatDexModal(ctx, core) {
    const { W, H, capsuleBottom, safeBottom } = this.layout;
    ctx.save();
    ctx.fillStyle = 'rgba(42, 26, 16, 0.55)';
    ctx.fillRect(0, 0, W, H);

    const mx = 16;
    const my = Math.max(capsuleBottom + 12, 68);
    const mw = W - 32;
    const mh = Math.min(H - my - safeBottom - 16, 540);

    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#d9be98';
    ctx.lineWidth = 2;
    roundRectPath(ctx, mx, my, mw, mh, 20);
    ctx.fill();
    ctx.stroke();

    const unlockedCount = core.unlockedBreeds ? core.unlockedBreeds.size : 1;
    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`猫咪图鉴（${unlockedCount}/10）`, mx + 18, my + 28);

    const closeX = mx + mw - 36;
    const closeY = my + 12;
    this._drawCloseBtn(ctx, closeX, closeY, 28);
    this._addHit(closeX - 4, closeY - 4, 36, 36, () => this.closeModal());

    // 2 列 x 5 行卡片
    const gridX = mx + 14;
    const gridY = my + 52;
    const gridW = mw - 28;
    const gridH = mh - 68;
    const cols = 2;
    const rows = 5;
    const gap = 8;
    const cw = (gridW - gap) / cols;
    const ch = (gridH - gap * (rows - 1)) / rows;

    BREEDS.forEach((b, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = gridX + c * (cw + gap);
      const cy = gridY + r * (ch + gap);
      const unlocked = core.unlockedBreeds && core.unlockedBreeds.has(b.id);

      ctx.fillStyle = unlocked ? '#ffffff' : '#f2ebe0';
      ctx.strokeStyle = unlocked ? '#e4cfa9' : '#d8cab8';
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, cx, cy, cw, ch, 12);
      ctx.fill();
      ctx.stroke();

      // 立绘头像
      const sp = this.sprites[`${b.id}_idle`];
      const imgSz = Math.min(ch - 10, 48);
      const ix = cx + 8;
      const iy = cy + (ch - imgSz) / 2;
      if (sp && sp.complete && sp.width > 0) {
        ctx.save();
        if (!unlocked) ctx.globalAlpha = 0.28;
        ctx.drawImage(sp, ix, iy, imgSz, imgSz);
        ctx.restore();
      }
      if (!unlocked) {
        this._drawIcon(ctx, 'lock', ix + imgSz / 2, iy + imgSz / 2, 7, '#8c7a6b');
      }

      // 品种名 & 性格标签
      const tx = ix + imgSz + 8;
      ctx.fillStyle = unlocked ? '#4a2e1b' : '#9c8a78';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.name, tx, cy + ch * 0.36);

      ctx.fillStyle = unlocked ? '#8c674a' : '#b2a292';
      ctx.font = '10px sans-serif';
      ctx.fillText(unlocked ? b.tag : '通关解锁', tx, cy + ch * 0.68);
    });

    ctx.restore();
  }

  // ===== 过关结算弹窗 =====
  _drawWinModal(ctx, core) {
    const { W, H } = this.layout;
    const lvl = core.level;
    const stars = core.getStarCount();

    ctx.save();
    ctx.fillStyle = 'rgba(42, 26, 16, 0.50)';
    ctx.fillRect(0, 0, W, H);

    const mw = Math.min(W - 44, 330);
    const mh = 286;
    const mx = (W - mw) / 2;
    const my = (H - mh) / 2;

    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#e0c294';
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, mx, my, mw, mh, 22);
    ctx.fill();
    ctx.stroke();

    // 3 颗大矢量星
    for (let i = 0; i < 3; i++) {
      this._drawStar(ctx, W / 2 + (i - 1) * 42, my + 44, 16, i < stars);
    }

    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(core.isDailyMode ? '今日挑战完成！' : '房间 100% 铺满啦！', W / 2, my + 84);

    if (core.isDailyMode) {
      ctx.fillStyle = '#d97706';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`每日挑战连胜 ${core.dailyState.streak || 1} 天`, W / 2, my + 108);
    }

    // 治愈猫咪日记文案（自动换行）
    const diary = (lvl && lvl.diary) || '“每只小猫都找到了最舒服的姿势，呼噜呼噜睡着啦。”';
    ctx.fillStyle = '#7c5a3e';
    ctx.font = '13px sans-serif';
    this._drawWrappedText(ctx, diary, W / 2, my + 136, mw - 44, 20);

    // 底部双按钮：分享给好友 + 下一关
    const btnY = my + mh - 66;
    const btnH = 44;
    const btnGap = 12;
    const btnW = (mw - 36 - btnGap) / 2;

    // 分享按钮
    const shareX = mx + 18;
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, shareX, btnY, btnW, btnH, 14);
    ctx.fill();
    ctx.stroke();
    this._drawIcon(ctx, 'share', shareX + 24, btnY + btnH / 2, 7, '#b45309');
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('分享给好友', shareX + btnW / 2 + 8, btnY + btnH / 2 + 0.5);
    this._addHit(shareX, btnY, btnW, btnH, () => {
      if (this.actions.onShare) this.actions.onShare();
    });

    // 下一关按钮
    const nextX = shareX + btnW + btnGap;
    ctx.fillStyle = '#f59e0b';
    roundRectPath(ctx, nextX, btnY, btnW, btnH, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(core.isDailyMode ? '返回主线' : '下一关', nextX + btnW / 2, btnY + btnH / 2 + 0.5);
    this._addHit(nextX, btnY, btnW, btnH, () => {
      this.closeModal();
      if (this.actions.onNextLevel) this.actions.onNextLevel();
    });

    ctx.restore();
  }

  // ===== 轻量 Toast =====
  _drawToast(ctx) {
    if (!this.toastText || Date.now() > this.toastUntil) return;
    const { W } = this.layout;
    const ty = this.bottomBarY - 34;
    ctx.save();
    ctx.font = 'bold 12px sans-serif';
    const tw = ctx.measureText(this.toastText).width + 28;
    ctx.fillStyle = 'rgba(74, 46, 27, 0.88)';
    roundRectPath(ctx, (W - tw) / 2, ty, tw, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#fffaf2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.toastText, W / 2, ty + 14.5);
    ctx.restore();
  }

  // ===== 纯矢量图标绘制（彻底零 Emoji） =====
  _drawStar(ctx, cx, cy, r, filled) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? '#f59e0b' : '#e5d5c0';
    ctx.fill();
    if (filled) {
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCloseBtn(ctx, x, y, sz) {
    ctx.save();
    ctx.fillStyle = '#f2e6d5';
    roundRectPath(ctx, x, y, sz, sz, sz / 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const p = 8;
    ctx.beginPath();
    ctx.moveTo(x + p, y + p);
    ctx.lineTo(x + sz - p, y + sz - p);
    ctx.moveTo(x + sz - p, y + p);
    ctx.lineTo(x + p, y + sz - p);
    ctx.stroke();
    ctx.restore();
  }

  _drawIcon(ctx, type, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (type === 'undo') {
      ctx.beginPath();
      ctx.arc(cx + 1, cy + 2, r * 0.72, -Math.PI * 0.85, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.65, cy - r * 0.15);
      ctx.lineTo(cx - r * 0.92, cy - r * 0.58);
      ctx.lineTo(cx - r * 0.35, cy - r * 0.62);
      ctx.stroke();
    } else if (type === 'reset') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.75, -Math.PI * 0.4, Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.25, cy - r * 0.95);
      ctx.lineTo(cx + r * 0.68, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.22, cy - r * 0.35);
      ctx.stroke();
    } else if (type === 'hint') {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.15, r * 0.62, Math.PI * 0.78, Math.PI * 2.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.3, cy + r * 0.48);
      ctx.lineTo(cx + r * 0.3, cy + r * 0.48);
      ctx.moveTo(cx - r * 0.22, cy + r * 0.78);
      ctx.lineTo(cx + r * 0.22, cy + r * 0.78);
      ctx.stroke();
    } else if (type === 'next') {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.65, cy);
      ctx.lineTo(cx + r * 0.65, cy);
      ctx.moveTo(cx + r * 0.18, cy - r * 0.52);
      ctx.lineTo(cx + r * 0.68, cy);
      ctx.lineTo(cx + r * 0.18, cy + r * 0.52);
      ctx.stroke();
    } else if (type === 'grid') {
      const s = r * 0.55;
      const g = r * 0.25;
      [-1, 1].forEach((dx) => {
        [-1, 1].forEach((dy) => {
          ctx.fillRect(cx + dx * (s * 0.5 + g * 0.5) - s / 2, cy + dy * (s * 0.5 + g * 0.5) - s / 2, s, s);
        });
      });
    } else if (type === 'calendar') {
      roundRectPath(ctx, cx - r * 0.78, cy - r * 0.65, r * 1.56, r * 1.42, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.78, cy - r * 0.15);
      ctx.lineTo(cx + r * 0.78, cy - r * 0.15);
      ctx.moveTo(cx - r * 0.38, cy - r * 0.88);
      ctx.lineTo(cx - r * 0.38, cy - r * 0.48);
      ctx.moveTo(cx + r * 0.38, cy - r * 0.88);
      ctx.lineTo(cx + r * 0.38, cy - r * 0.48);
      ctx.stroke();
    } else if (type === 'book') {
      roundRectPath(ctx, cx - r * 0.75, cy - r * 0.8, r * 1.5, r * 1.6, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.28, cy - r * 0.8);
      ctx.lineTo(cx - r * 0.28, cy + r * 0.8);
      ctx.stroke();
    } else if (type === 'lock') {
      roundRectPath(ctx, cx - r * 0.65, cy - r * 0.15, r * 1.3, r * 1.0, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.18, r * 0.42, Math.PI, 0);
      ctx.stroke();
    } else if (type === 'share') {
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.45);
      ctx.lineTo(cx, cy - r * 0.65);
      ctx.moveTo(cx - r * 0.45, cy - r * 0.2);
      ctx.lineTo(cx, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.45, cy - r * 0.2);
      ctx.moveTo(cx - r * 0.68, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.68, cy + r * 0.72);
      ctx.lineTo(cx + r * 0.68, cy + r * 0.72);
      ctx.lineTo(cx + r * 0.68, cy + r * 0.25);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawWrappedText(ctx, text, cx, startY, maxWidth, lineHeight) {
    let line = '';
    let y = startY;
    for (let i = 0; i < text.length; i++) {
      const test = line + text[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        ctx.fillText(line, cx, y);
        line = text[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, y);
  }
}

module.exports = UIManager;
