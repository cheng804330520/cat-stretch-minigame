// GameUI: 纯 Canvas 2D 首屏、游戏 HUD、每日月历打卡、选关/图鉴/热梗结算弹窗
// 严格零 DOM、零原生 ctx.roundRect、零系统 Emoji

const { BREEDS, roundRectPath } = require('./renderer');
const { getQuotePool } = require('./quotes');

class GameUI {
  constructor(W, H, menuRect, safeBottom) {
    this.W = W;
    this.H = H;
    this.menuRect = menuRect;
    this.safeBottom = safeBottom || 0;

    this.scene = 'home';     // 'home' | 'play'
    this.activeModal = null; // null | 'levels' | 'dex' | 'daily_cal'
    this.selectedChapter = 0;
    this.toastText = '';
    this.toastUntil = 0;

    // 首屏互动猫状态
    this.heroBreedIdx = 0;
    this.heroQuoteIdx = 0;
    this.heroBounceUntil = 0;

    // 结算页点击猫轮播热梗状态
    this.winBreedIdx = 0;
    this.winQuoteIdx = 0;
    this.winCatBounceUntil = 0;

    // 7 连点标题隐藏开发者模式
    this.devMode = false;
    this.titleTapCount = 0;
    this.titleTapTimer = 0;

    this.tick = 0;
    this.hitZones = [];
  }

  showToast(text, dur = 1800) {
    this.toastText = text;
    this.toastUntil = Date.now() + dur;
  }

  prepareWinCard(core) {
    this.winBreedIdx = core.getLeadBreedIdx();
    this.winQuoteIdx = 0;
    this.winCatBounceUntil = 0;
  }

  cycleWinQuote() {
    const pool = getQuotePool(this.winBreedIdx);
    this.winQuoteIdx = (this.winQuoteIdx + 1) % pool.length;
    this.winCatBounceUntil = Date.now() + 220;
  }

  cycleHeroCat(core) {
    const unlocked = [...core.unlockedBreeds].sort((a, b) => a - b);
    if (unlocked.length > 1) {
      const pos = unlocked.indexOf(this.heroBreedIdx);
      this.heroBreedIdx = unlocked[(pos + 1) % unlocked.length];
    } else {
      this.heroBreedIdx = unlocked[0] || 0;
    }
    const pool = getQuotePool(this.heroBreedIdx);
    this.heroQuoteIdx = (this.heroQuoteIdx + 1) % pool.length;
    this.heroBounceUntil = Date.now() + 240;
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

  renderHome(ctx, core, renderer, audio, totalLevels) {
    this.tick += 1;
    this.hitZones = [];
    const now = Date.now();
    const topY = Math.max(14, this.menuRect.top);

    // 柔和暖阳背景 + 柔光圆晕
    ctx.fillStyle = '#f8f0e3';
    ctx.fillRect(0, 0, this.W, this.H);

    ctx.save();
    const grad = ctx.createRadialGradient(this.W / 2, this.H * 0.34, 18, this.W / 2, this.H * 0.34, this.W * 0.56);
    grad.addColorStop(0, 'rgba(255, 232, 190, 0.85)');
    grad.addColorStop(1, 'rgba(248, 240, 227, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.restore();

    // 顶部左侧：声音键 + 已铺满进度胶囊（避开微信右上角胶囊）
    const pillY = topY + 2;
    ctx.save();
    ctx.fillStyle = audio.enabled ? '#e88b3a' : '#fffbf2';
    roundRectPath(ctx, 16, pillY, 32, 28, 14);
    ctx.fill();
    ctx.strokeStyle = audio.enabled ? '#c96f22' : '#e2cba5';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    this._drawSpeakerIcon(ctx, 32, pillY + 14, audio.enabled, audio.enabled ? '#ffffff' : '#7a5438');
    this._regZone('sound', 16, pillY, 32, 28);

    const progLabel = `已铺满 ${core.clearedLevels.size}/${totalLevels} 间`;
    ctx.fillStyle = '#fffbf2';
    roundRectPath(ctx, 56, pillY, 114, 28, 14);
    ctx.fill();
    ctx.strokeStyle = '#e2cba5';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#6e472b';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(progLabel, 113, pillY + 14.5);
    ctx.restore();

    // 主标题（7连点开启开发者模式）
    const titleY = Math.max(this.menuRect.bottom + 46, this.H * 0.16);
    ctx.save();
    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.devMode ? '拉长猫猫 [DEV]' : '拉长猫猫', this.W / 2, titleY);
    this._regZone('title', this.W / 2 - 110, titleY - 22, 220, 44);

    ctx.fillStyle = '#8c674a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('伸个懒腰，把整个房间铺满吧', this.W / 2, titleY + 30);
    ctx.restore();

    // 中央主视觉互动猫咪卡片
    const heroY = this.H * 0.40;
    const bob = Math.sin(this.tick * 0.06) * 4;
    let bounceScale = 1;
    if (now < this.heroBounceUntil) {
      const p = (this.heroBounceUntil - now) / 240;
      bounceScale = 1 + Math.sin(p * Math.PI) * 0.14;
    }

    ctx.save();
    // 猫窝暖色圆垫底座
    ctx.fillStyle = '#ead2af';
    ctx.beginPath();
    ctx.ellipse(this.W / 2, heroY + 62, 84, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5e4c8';
    ctx.beginPath();
    ctx.ellipse(this.W / 2, heroY + 58, 76, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // 主角猫立绘
    const heroBreed = BREEDS[this.heroBreedIdx] || BREEDS[0];
    const sp = renderer.sprites[`${heroBreed.id}_happy`] || renderer.sprites[`${heroBreed.id}_idle`];
    const catSz = 136 * bounceScale;
    if (sp && sp.complete) {
      ctx.drawImage(sp, this.W / 2 - catSz / 2, heroY - catSz / 2 + bob - 4, catSz, catSz);
    }
    this._regZone('home_hero_cat', this.W / 2 - 76, heroY - 72, 152, 148);

    // 语录轻气泡
    const pool = getQuotePool(this.heroBreedIdx);
    const quote = pool[this.heroQuoteIdx % pool.length];
    const qw = Math.min(this.W - 44, Math.max(210, quote.length * 12 + 24));
    const qy = heroY + 84;
    ctx.fillStyle = '#fffdf8';
    roundRectPath(ctx, (this.W - qw) / 2, qy, qw, 30, 15);
    ctx.fill();
    ctx.strokeStyle = '#e4c9a1';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#6e472b';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(quote, this.W / 2, qy + 15.5);

    ctx.fillStyle = '#a58465';
    ctx.font = '11px sans-serif';
    ctx.fillText(`点点${heroBreed.name}换一只互动`, this.W / 2, qy + 44);
    ctx.restore();

    // 下一个里程碑进度条
    const ms = core.getNextMilestone();
    const msW = Math.min(this.W - 56, 300);
    const msX = (this.W - msW) / 2;
    const msY = Math.max(qy + 64, this.H * 0.62);
    this._drawMilestoneBar(ctx, ms, msX, msY, msW);

    // 主 CTA：3D 果冻「继续第 X 关」大按钮
    const ctaW = Math.min(this.W - 56, 286);
    const ctaH = 56;
    const ctaX = (this.W - ctaW) / 2;
    const ctaY = msY + 46;
    ctx.save();
    ctx.fillStyle = '#c4681c';
    roundRectPath(ctx, ctaX, ctaY + 5, ctaW, ctaH, 28);
    ctx.fill();
    ctx.fillStyle = '#ee8f38';
    roundRectPath(ctx, ctaX, ctaY, ctaW, ctaH, 28);
    ctx.fill();
    // 顶部柔和光泽
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRectPath(ctx, ctaX + 18, ctaY + 6, ctaW - 36, 12, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nextLvlNum = Math.min(totalLevels, core.levelIdx + 1);
    ctx.fillText(`继续第 ${nextLvlNum} 关`, this.W / 2, ctaY + ctaH / 2 + 1);
    ctx.restore();
    this._regZone('home_play', ctaX, ctaY, ctaW, ctaH);

    // 底部三联轻入口：每日打卡 / 120 关 / 猫咪图鉴
    const subY = ctaY + ctaH + 20;
    const subGap = 10;
    const subW = (ctaW - subGap * 2) / 3;
    const subH = 46;
    const todayDone = core.isTodayDailyCleared();
    const subBtns = [
      { id: 'daily_cal', label: '每日打卡', badge: !todayDone },
      { id: 'levels', label: '120 关', badge: false },
      { id: 'dex', label: `图鉴 ${core.unlockedBreeds.size}/10`, badge: false }
    ];
    subBtns.forEach((b, idx) => {
      const bx = ctaX + idx * (subW + subGap);
      ctx.save();
      ctx.fillStyle = '#dfcaaa';
      roundRectPath(ctx, bx, subY + 3, subW, subH, 14);
      ctx.fill();
      ctx.fillStyle = '#fffcf5';
      roundRectPath(ctx, bx, subY, subW, subH, 14);
      ctx.fill();
      ctx.strokeStyle = '#e2cba5';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#5c361e';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, bx + subW / 2, subY + subH / 2 + 0.5);

      if (b.badge) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx + subW - 9, subY + 9, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      this._regZone(b.id, bx, subY, subW, subH);
    });

    // 弹窗层
    if (this.activeModal === 'levels') this._renderLevelModal(ctx, core, totalLevels);
    else if (this.activeModal === 'dex') this._renderDexModal(ctx, core, renderer);
    else if (this.activeModal === 'daily_cal') this._renderDailyCalendarModal(ctx, core);

    this._renderToast(ctx, { boardY: this.H * 0.72, boardSize: 60 });
  }

  renderPlay(ctx, core, renderer, audio, totalLevels, layout) {
    this.tick += 1;
    this.hitZones = [];
    this._renderHeader(ctx, core, audio, layout);
    this._renderBottomBar(ctx, core, totalLevels, layout);

    if (this.activeModal === 'levels') {
      this._renderLevelModal(ctx, core, totalLevels);
    } else if (this.activeModal === 'dex') {
      this._renderDexModal(ctx, core, renderer);
    } else if (this.activeModal === 'daily_cal') {
      this._renderDailyCalendarModal(ctx, core);
    } else if (core.won && renderer.winModalReady) {
      this._renderWinModal(ctx, core, renderer);
    }

    this._renderToast(ctx, layout);
  }

  _drawMilestoneBar(ctx, ms, x, y, w) {
    ctx.save();
    ctx.fillStyle = '#7a5438';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const text = ms.done
      ? '全部 10 只猫咪已集齐！'
      : `距离解锁「${ms.label}」还差 ${ms.remaining} 关`;
    ctx.fillText(text, x, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a07958';
    ctx.fillText(ms.done ? 'MAX' : `${ms.current}/${ms.target}`, x + w, y);

    const barY = y + 12;
    const barH = 9;
    ctx.fillStyle = '#e7d7be';
    roundRectPath(ctx, x, barY, w, barH, 4.5);
    ctx.fill();

    const fillW = Math.max(barH, w * ms.pct);
    ctx.fillStyle = ms.done ? '#10b981' : '#ee8f38';
    roundRectPath(ctx, x, barY, fillW, barH, 4.5);
    ctx.fill();
    ctx.restore();
  }

  _renderHeader(ctx, core, audio, layout) {
    const lvl = core.level;
    const topY = layout.headerTop;
    const leftX = 16;

    ctx.save();
    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleY = topY + this.menuRect.height / 2;
    ctx.fillText(this.devMode ? '拉长猫猫 [DEV]' : '拉长猫猫', leftX, titleY);
    this._regZone('title', leftX, topY - 4, 150, 38);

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

    // 右侧功能按钮排：主页、声音、选关、每日、图鉴
    const pillH = 26;
    const pillY = row2Y + 6;
    const pills = [
      { id: 'dex', label: '图鉴', w: 42, active: this.activeModal === 'dex' },
      { id: 'daily_cal', label: core.mode === 'daily' ? '打卡' : '每日', w: 42, active: core.mode === 'daily' || this.activeModal === 'daily_cal' },
      { id: 'levels', label: '选关', w: 42, active: this.activeModal === 'levels' },
      { id: 'sound', label: '', w: 28, active: audio.enabled, icon: 'sound' },
      { id: 'go_home', label: '', w: 28, active: false, icon: 'home' }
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
      } else if (p.icon === 'home') {
        this._drawHomeIcon(ctx, px + p.w / 2, pillY + pillH / 2, '#7a5438');
      } else {
        ctx.fillStyle = p.active ? '#ffffff' : '#5c361e';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, px + p.w / 2, pillY + pillH / 2 + 0.5);
      }
      this._regZone(p.id, px, pillY, p.w, pillH);
      curRight = px - 5;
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
      ctx.fillStyle = b.highlight ? '#c96f22' : (b.disabled ? '#d8ccb8' : '#dfcaaa');
      roundRectPath(ctx, bx, btnY + 3, btnW, btnH, 13);
      ctx.fill();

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

  _renderDailyCalendarModal(ctx, core) {
    this._drawModalBackdrop(ctx);
    const mw = Math.min(this.W - 28, 352);
    const mh = 436;
    const mx = (this.W - mw) / 2;
    const my = (this.H - mh) / 2;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0..11
    const todayDate = now.getDate();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay(); // 0=Sun

    this._drawModalShell(ctx, mx, my, mw, mh, `每日挑战 · ${year}年${month + 1}月`);

    // 连胜徽章条
    const statY = my + 54;
    ctx.save();
    ctx.fillStyle = '#fde7c8';
    roundRectPath(ctx, mx + 18, statY, mw - 36, 30, 12);
    ctx.fill();
    ctx.fillStyle = '#9a4a12';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const streak = core.dailyStats.streak || 0;
    const clearedThisMonth = [...core.dailyDates].filter(d => d.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)).length;
    ctx.fillText(`当前连胜 ${streak} 天  ·  本月已盖章 ${clearedThisMonth} 次`, mx + mw / 2, statY + 15.5);

    // 星期表头
    const weekY = statY + 46;
    const gridX = mx + 18;
    const gridW = mw - 36;
    const colW = gridW / 7;
    const weeks = ['日', '一', '二', '三', '四', '五', '六'];
    ctx.fillStyle = '#9b7b5d';
    ctx.font = 'bold 11px sans-serif';
    weeks.forEach((w, i) => {
      ctx.fillText(w, gridX + (i + 0.5) * colW, weekY);
    });

    // 日期格子 + 猫爪打卡印章
    const startY = weekY + 20;
    const rowH = 38;
    for (let d = 1; d <= daysInMonth; d++) {
      const slot = firstWeekday + (d - 1);
      const r = Math.floor(slot / 7);
      const c = slot % 7;
      const cx = gridX + (c + 0.5) * colW;
      const cy = startY + r * rowH + 14;
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const stamped = core.dailyDates.has(dateStr);
      const isToday = d === todayDate;

      if (isToday) {
        ctx.strokeStyle = '#e88b3a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (stamped) {
        ctx.fillStyle = '#fde2bd';
        ctx.beginPath();
        ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
        ctx.fill();
        this._drawMiniPaw(ctx, cx, cy, '#e07a2c');
      } else {
        ctx.fillStyle = isToday ? '#d96b1f' : (d < todayDate ? '#b59d84' : '#6e4e34');
        ctx.font = isToday ? 'bold 12px sans-serif' : '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(d), cx, cy + 0.5);
      }
    }

    // 底部按钮：开始/再玩今日挑战
    const ctaY = my + mh - 62;
    const ctaW = mw - 44;
    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, mx + 22, ctaY, ctaW, 44, 15);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = core.isTodayDailyCleared() ? '今日已盖章 · 再玩一次' : '开始今日挑战';
    ctx.fillText(label, mx + mw / 2, ctaY + 22.5);
    ctx.restore();

    this._regZone('start_daily', mx + 22, ctaY, ctaW, 44);
  }

  _renderLevelModal(ctx, core, totalLevels) {
    this._drawModalBackdrop(ctx);
    const mw = Math.min(this.W - 28, 356);
    const mh = Math.min(this.H - 120, 480);
    const mx = (this.W - mw) / 2;
    const my = (this.H - mh) / 2;

    this._drawModalShell(ctx, mx, my, mw, mh, `选择关卡（共 ${totalLevels} 关）`);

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

  _renderWinModal(ctx, core, renderer) {
    this._drawModalBackdrop(ctx);
    const mw = Math.min(this.W - 36, 336);
    const mh = 376;
    const mx = (this.W - mw) / 2;
    const my = Math.max(this.menuRect.bottom + 14, (this.H - mh) / 2);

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
      const sy = my + (i === 1 ? 30 : 36);
      this._drawVectorStar(ctx, mx + mw / 2 + (i - 1) * 42, sy, i === 1 ? 17 : 13, i < stars ? '#f59e0b' : '#e2d6c3');
    }

    ctx.fillStyle = '#4a2e1b';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(core.mode === 'daily' ? '今日猫爪盖章成功！' : '房间 100% 铺满啦！', mx + mw / 2, my + 70);

    // 可点击轮播语录的主角猫立绘
    const now = Date.now();
    let catScale = 1;
    if (now < this.winCatBounceUntil) {
      const p = (this.winCatBounceUntil - now) / 220;
      catScale = 1 + Math.sin(p * Math.PI) * 0.16;
    }
    const breed = BREEDS[this.winBreedIdx] || BREEDS[0];
    const sp = renderer.sprites[`${breed.id}_happy`];
    const catCx = mx + mw / 2;
    const catCy = my + 128;
    ctx.fillStyle = '#f5e4c8';
    ctx.beginPath();
    ctx.arc(catCx, catCy, 42, 0, Math.PI * 2);
    ctx.fill();
    if (sp && sp.complete) {
      const sz = 78 * catScale;
      ctx.drawImage(sp, catCx - sz / 2, catCy - sz / 2, sz, sz);
    }
    this._regZone('win_cat_tap', catCx - 48, catCy - 46, 96, 92);

    // 专属热梗语录气泡
    const pool = getQuotePool(this.winBreedIdx);
    const quote = pool[this.winQuoteIdx % pool.length];
    ctx.fillStyle = '#7c563a';
    ctx.font = '13px sans-serif';
    this._drawWrappedText(ctx, quote, mx + mw / 2, my + 190, mw - 42, 19);

    ctx.fillStyle = '#b08f6e';
    ctx.font = '10px sans-serif';
    ctx.fillText(`点点${breed.name}换一句热梗语录`, mx + mw / 2, my + 236);

    // 里程碑进度条
    const ms = core.getNextMilestone();
    this._drawMilestoneBar(ctx, ms, mx + 22, my + 262, mw - 44);

    // 底部双按钮：晒战绩 + 下一关
    const bw = (mw - 42) / 2;
    const by = my + mh - 58;
    ctx.fillStyle = '#f5e8d4';
    roundRectPath(ctx, mx + 16, by, bw, 42, 14);
    ctx.fill();
    ctx.fillStyle = '#6e472b';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('晒战绩给好友', mx + 16 + bw / 2, by + 21.5);
    this._regZone('win_share', mx + 16, by, bw, 42);

    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, mx + 26 + bw, by, bw, 42, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(core.mode === 'daily' ? '返回主线' : '下一关', mx + 26 + bw + bw / 2, by + 21.5);
    this._regZone('win_next', mx + 26 + bw, by, bw, 42);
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

  _drawMiniPaw(ctx, cx, cy, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy + 2.2, 4.2, 0, Math.PI * 2);
    ctx.fill();
    [[-4.2, -3.2], [0, -5], [4.2, -3.2]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 1.9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  _drawHomeIcon(ctx, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx, cy - 5.5);
    ctx.lineTo(cx + 6, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 4.2, cy - 0.5);
    ctx.lineTo(cx - 4.2, cy + 5.2);
    ctx.lineTo(cx + 4.2, cy + 5.2);
    ctx.lineTo(cx + 4.2, cy - 0.5);
    ctx.stroke();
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
