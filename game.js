// 拉长猫猫 · 微信小游戏原生入口 (v1.4 全身互动猫窝养成、12 件互动家具、16 品种猫与 GM 工程调试面板)
const PlatformAdapter = require('./src/platform');
const AudioEngine = require('./src/audio');
const PichattoCore = require('./src/core');
const { GameRenderer, BREEDS } = require('./src/renderer');
const { DECOR_ITEMS } = require('./src/home_decor');
const GameUI = require('./src/ui');
const LEVELS = require('./src/levels');

const platform = new PlatformAdapter();
const audio = new AudioEngine(platform);
const sys = platform.getSystemInfo();
const menuRect = platform.getMenuButtonRect();
const W = sys.windowWidth;
const H = sys.windowHeight;
const DPR = Math.min(sys.pixelRatio || 2, 2);

const canvas = platform.createCanvas();
canvas.width = W * DPR;
canvas.height = H * DPR;
const ctx = canvas.getContext('2d');
ctx.scale(DPR, DPR);

const renderer = new GameRenderer(platform);
const ui = new GameUI(W, H, menuRect, sys.safeBottom);

let savedIdx = platform.getStorage('cat_stretch_current_idx', 0);
if (typeof savedIdx !== 'number' || savedIdx < 0 || savedIdx >= LEVELS.length) savedIdx = 0;

let lastLayout = null;

const core = new PichattoCore(platform, audio, {
  onLevelLoaded: () => {
    renderer.resetEffects();
    lastLayout = ui.computeLayout(core);
  },
  onStep: (nodeIdx) => {
    renderer.triggerBounce(nodeIdx, 0.12, 130);
  },
  onBack: (nodeIdx) => {
    renderer.triggerBounce(nodeIdx, 0.08, 110);
  },
  onNodeComplete: (nodeIdx, r, c) => {
    renderer.triggerBounce(nodeIdx, 0.22, 240);
    if (lastLayout) {
      const hx = lastLayout.ox + (c + 0.5) * lastLayout.cell;
      const hy = lastLayout.oy + (r + 0.5) * lastLayout.cell;
      renderer.spawnParticles(hx, hy, 7, 'star');
    }
  },
  onPickup: (r, c, reward) => {
    if (lastLayout) {
      const hx = lastLayout.ox + (c + 0.5) * lastLayout.cell;
      const hy = lastLayout.oy + (r + 0.5) * lastLayout.cell;
      renderer.spawnParticles(hx, hy, 6, 'mixed');
      renderer.spawnFloatingText(hx, hy - 10, `+${reward} 小鱼干`, '#d97706');
    }
  },
  onCombo: (combo, r, c, bonus) => {
    if (lastLayout) {
      const hx = lastLayout.ox + (c + 0.5) * lastLayout.cell;
      const hy = lastLayout.oy + (r + 0.5) * lastLayout.cell;
      renderer.spawnParticles(hx, hy, 10, 'mixed');
      renderer.spawnFloatingText(hx, hy - 22, `COMBO x${combo}  +${bonus}`, '#ea580c');
    }
  },
  onAutoSlurpStart: (nodeIdx) => {
    if (lastLayout) {
      renderer.spawnFloatingText(lastLayout.boardX + lastLayout.boardSize / 2, lastLayout.boardY + 26, '哧溜绝杀！', '#e11d48');
    }
  },
  onIceSlide: (nodeIdx) => {
    renderer.triggerBounce(nodeIdx, 0.18, 200);
    const p = core.paths[nodeIdx];
    if (lastLayout && p && p.length) {
      const [tr, tc] = p[p.length - 1];
      renderer.spawnParticles(lastLayout.ox + (tc + 0.5) * lastLayout.cell, lastLayout.oy + (tr + 0.5) * lastLayout.cell, 6, 'ice');
    }
    ui.showToast('哧溜！在滑溜冰面上一滑到底啦', 1400);
  },
  onSwitchOpen: () => {
    ui.showToast('猫爪开关踩下，围栏门打开啦！', 1600);
  },
  onBump: (nodeIdx, reason) => {
    if (reason === 'gate') ui.showToast('先让猫咪踩住红猫爪开关打开围栏门哦', 1600);
  },
  onPortalJump: (nodeIdx) => {
    renderer.triggerBounce(nodeIdx, 0.18, 200);
    ui.showToast('钻过猫隧道啦！从出口继续拉', 1600);
  },
  onSleepyWake: (nodeIdx) => {
    renderer.triggerBounce(nodeIdx, 0.22, 260);
    ui.showToast('睡猫被吵醒啦，快帮它伸懒腰！', 1800);
  },
  onWin: (info) => {
    lastLayout = ui.computeLayout(core);
    ui.prepareWinCard(core);
    renderer.startWinWave(core, lastLayout);
    if (info && info.newlyUnlocked) {
      ui.showToast('解锁新猫咪啦！回猫窝看看吧', 2000);
    }
  }
});

function enterMainLevel(idx) {
  const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
  platform.setStorage('cat_stretch_current_idx', safe);
  core.loadLevel(LEVELS[safe], safe, 'main');
  ui.scene = 'play';
  ui.activeModal = null;
}

function enterDailyLevel() {
  const today = core.getTodayStr();
  const dailyLvl = core.buildDailyLevel(LEVELS, today);
  core.loadLevel(dailyLvl, core.levelIdx, 'daily', today);
  ui.scene = 'play';
  ui.activeModal = null;
  ui.showToast('已进入今日每日挑战', 1500);
}

core.loadLevel(LEVELS[savedIdx], savedIdx, 'main');
ui.scene = 'home';

function hitBoard(x, y) {
  const g = lastLayout || ui.computeLayout(core);
  const c = Math.floor((x - g.ox) / g.cell);
  const r = Math.floor((y - g.oy) / g.cell);
  if (r < 0 || r >= core.level.rows || c < 0 || c >= core.level.cols) return null;
  return { r, c };
}

function handleGmCommand(payload) {
  if (!payload) return;
  const cmd = payload.cmd;
  audio.playClick();
  if (cmd === 'jump') {
    enterMainLevel(payload.idx);
    ui.showToast(`GM：已跳转至第 ${core.levelIdx + 1} 关`, 1500);
  } else if (cmd === 'jump_rel') {
    const next = Math.max(0, Math.min(LEVELS.length - 1, core.levelIdx + payload.delta));
    enterMainLevel(next);
    ui.showToast(`GM：已跳转至第 ${next + 1} 关`, 1400);
  } else if (cmd === 'unlock_levels') {
    core.gmUnlockAllLevels(LEVELS.length);
    ui.devMode = true;
    ui.showToast(`GM：已解锁全部 ${LEVELS.length} 关！`, 1600);
  } else if (cmd === 'add_hints') {
    const left = core.gmAddHints(payload.delta);
    ui.showToast(`GM：免费提示已增至 ${left} 次`, 1400);
  } else if (cmd === 'instant_win') {
    ui.activeModal = null;
    if (ui.scene !== 'play') ui.scene = 'play';
    const ok = core.gmInstantWin();
    if (!ok) ui.showToast('当前关卡已处于通关状态', 1300);
  } else if (cmd === 'toggle_dev') {
    ui.devMode = !ui.devMode;
    ui.showToast(ui.devMode ? 'GM：已开启 DEV 自由跳关' : 'GM：已关闭 DEV 模式', 1400);
  } else if (cmd === 'add_fish') {
    const cur = core.gmAddFish(payload.delta);
    ui.showToast(`GM：小鱼干已增至 ${cur}`, 1400);
  } else if (cmd === 'set_fish') {
    core.gmSetFish(payload.val);
    ui.showToast(`GM：小鱼干已设为 ${payload.val}`, 1400);
  } else if (cmd === 'unlock_breeds') {
    core.gmUnlockAllBreeds(BREEDS.length);
    ui.showToast(`GM：已解锁全部 ${BREEDS.length} 个猫咪品种！`, 1600);
  } else if (cmd === 'buy_all_decor') {
    core.gmBuyAllDecor(DECOR_ITEMS);
    ui.showToast(`GM：已购入并摆放全部 ${DECOR_ITEMS.length} 件家具！`, 1600);
  } else if (cmd === 'reset_all') {
    core.gmResetStorage();
    ui.devMode = false;
    core.loadLevel(LEVELS[0], 0, 'main');
    ui.activeModal = null;
    ui.scene = 'home';
    ui.showToast('GM：所有本地存档已重置', 1600);
  }
}

function handleZoneAction(z, tapX, tapY) {
  if (!z) return false;
  if (z.id === 'title') {
    ui.handleTitleTap();
    return true;
  }
  if (z.id === 'gm') {
    audio.playClick();
    ui.activeModal = ui.activeModal === 'gm' ? null : 'gm';
    return true;
  }
  if (z.id === 'gm_action') {
    handleGmCommand(z.payload);
    return true;
  }
  if (z.id === 'home_cat') {
    audio.playStep(4);
    ui.tapHomeCat(z.payload.breedIdx);
    return true;
  }
  if (z.id === 'home_floor') {
    audio.playStep(2);
    ui.tapHomeFloor(tapX, tapY, z.payload.roomRect);
    return true;
  }
  if (z.id === 'home_play') {
    audio.playClick();
    enterMainLevel(core.levelIdx);
    return true;
  }
  if (z.id === 'go_home') {
    audio.playClick();
    ui.activeModal = null;
    ui.scene = 'home';
    return true;
  }
  if (z.id === 'decor') {
    audio.playClick();
    ui.activeModal = ui.activeModal === 'decor' ? null : 'decor';
    return true;
  }
  if (z.id === 'decor_page') {
    audio.playClick();
    ui.decorPage = z.payload.page;
    return true;
  }
  if (z.id === 'dex_page') {
    audio.playClick();
    ui.dexPage = z.payload.page;
    return true;
  }
  if (z.id === 'decor_action') {
    const res = core.buyOrToggleDecor(z.payload.id, z.payload.cost);
    if (!res.ok) {
      ui.showToast(`还差 ${res.need} 条小鱼干，多过几关就能买啦`, 1600);
    } else if (res.action === 'bought') {
      ui.showToast(`已购入并摆放「${z.payload.name}」！`, 1600);
    } else if (res.action === 'placed') {
      ui.showToast(`已将「${z.payload.name}」摆回猫窝`, 1300);
    } else {
      ui.showToast(`已收起「${z.payload.name}」`, 1300);
    }
    return true;
  }
  if (z.id === 'sound') {
    const on = audio.toggle();
    ui.showToast(on ? '音效与轻音乐已开启' : '已切换为静音模式', 1300);
    return true;
  }
  if (z.id === 'levels') {
    audio.playClick();
    ui.selectedChapter = Math.floor(core.levelIdx / 30);
    ui.activeModal = ui.activeModal === 'levels' ? null : 'levels';
    return true;
  }
  if (z.id === 'dex') {
    audio.playClick();
    platform.reportEvent('open_dex', { unlocked: core.unlockedBreeds.size });
    ui.activeModal = ui.activeModal === 'dex' ? null : 'dex';
    return true;
  }
  if (z.id === 'daily_cal') {
    audio.playClick();
    platform.reportEvent('open_daily_cal', { streak: core.dailyStats.streak || 0 });
    ui.activeModal = ui.activeModal === 'daily_cal' ? null : 'daily_cal';
    return true;
  }
  if (z.id === 'start_daily') {
    audio.playClick();
    enterDailyLevel();
    return true;
  }
  if (z.id === 'modal_close' || z.id === 'modal_bg') {
    audio.playClick();
    ui.activeModal = null;
    return true;
  }
  if (z.id === 'modal_card') return true;
  if (z.id === 'chapter_tab') {
    audio.playClick();
    ui.selectedChapter = z.payload.chapter;
    return true;
  }
  if (z.id === 'pick_level') {
    audio.playClick();
    enterMainLevel(z.payload.idx);
    return true;
  }
  if (z.id === 'undo') {
    if (!core.undo() && !core.won) ui.showToast('还没有可以撤销的步骤', 1200);
    return true;
  }
  if (z.id === 'reset') {
    core.reset();
    return true;
  }
  if (z.id === 'hint') {
    core.triggerHint();
    return true;
  }
  if (z.id === 'next') {
    if (core.mode === 'daily') {
      audio.playClick();
      enterMainLevel(core.levelIdx);
      return true;
    }
    if (z.payload && z.payload.disabled) {
      audio.playBump();
      ui.showToast('先铺满当前房间吧', 1400);
      return true;
    }
    audio.playClick();
    enterMainLevel((core.levelIdx + 1) % LEVELS.length);
    return true;
  }
  if (z.id === 'win_cat_tap') {
    audio.playStep(5);
    ui.cycleWinQuote();
    return true;
  }
  if (z.id === 'win_share') {
    audio.playClick();
    platform.reportEvent('win_share_click', { level_id: core.level.id });
    const ok = platform.shareCanvasSnapshot(canvas, {
      title: `我在《拉长猫猫》${core.getStarCount()}星铺满了${core.level.title}，快来试试！`
    });
    if (!ok) ui.showToast('微信小游戏真机可生成满屏猫猫战绩图分享', 1600);
    return true;
  }
  if (z.id === 'win_next') {
    audio.playClick();
    const prevId = core.level.id;
    if (core.mode === 'daily') {
      enterMainLevel(core.levelIdx);
    } else {
      platform.maybeShowInterstitial(prevId);
      enterMainLevel((core.levelIdx + 1) % LEVELS.length);
    }
    return true;
  }
  return false;
}

wx.onTouchStart((e) => {
  audio.unlock();
  const t = e.touches && e.touches[0];
  if (!t) return;
  const x = t.clientX, y = t.clientY;

  if (ui.scene === 'play' && core.won && !renderer.winModalReady) {
    renderer.skipWinWave();
    return;
  }

  const z = ui.hitTest(x, y);
  if (z) {
    handleZoneAction(z, x, y);
    return;
  }
  if (ui.scene !== 'play' || ui.activeModal) return;

  const rc = hitBoard(x, y);
  if (rc) {
    core.setDragPx(x, y);
    core.pointerDownCell(rc.r, rc.c);
  }
});

wx.onTouchMove((e) => {
  if (ui.scene !== 'play' || !core.isDragging || ui.activeModal) return;
  const t = e.touches && e.touches[0];
  if (!t) return;
  core.setDragPx(t.clientX, t.clientY);
  const rc = hitBoard(t.clientX, t.clientY);
  if (rc) core.pointerMoveCell(rc.r, rc.c);
});

wx.onTouchEnd(() => {
  core.pointerUp();
});

function loop() {
  if (ui.scene === 'home') {
    ui.renderHome(ctx, core, renderer, audio, LEVELS.length);
  } else {
    lastLayout = ui.computeLayout(core);
    ctx.fillStyle = '#f6efe4';
    ctx.fillRect(0, 0, W, H);
    renderer.renderBoard(ctx, core, lastLayout);
    ui.renderPlay(ctx, core, renderer, audio, LEVELS.length, lastLayout);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
