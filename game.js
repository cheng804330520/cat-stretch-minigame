// game.js: 拉长猫猫 · 微信小游戏原生主入口（零 DOM、零 roundRect、零系统 Emoji）
const PlatformAdapter = require('./src/platform');
const PichattoCore = require('./src/core');
const LEVELS = require('./src/levels');
const { BoardRenderer, BREEDS } = require('./src/renderer');
const UIManager = require('./src/ui');

const platform = new PlatformAdapter();
const safeLayout = platform.getSafeLayout();
const { W, H, DPR } = safeLayout;

const canvas = wx.createCanvas();
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
const ctx = canvas.getContext('2d');
ctx.scale(DPR, DPR);

// 预加载 33 张透明 PNG 精灵图（严格相对路径，无前导 /）
const SPRITES = {};
BREEDS.forEach((b) => {
  ['idle', 'stretch', 'happy'].forEach((expr) => {
    SPRITES[`${b.id}_${expr}`] = platform.createImage(`assets/sprites/${b.id}_${expr}.png`);
  });
});
['prop_yarn', 'prop_fish', 'prop_bag'].forEach((k) => {
  SPRITES[k] = platform.createImage(`assets/sprites/${k}.png`);
});

let currentIdx = platform.getStorage('cat_stretch_current_idx', 0);
if (typeof currentIdx !== 'number' || currentIdx < 0 || currentIdx >= LEVELS.length) {
  currentIdx = 0;
}

const renderer = new BoardRenderer(SPRITES);
let ui = null;

const core = new PichattoCore(platform, {
  onPortalJump: () => {
    if (ui) ui.showToast('钻过猫隧道啦！', 1400);
  },
  onWin: (info) => {
    if (ui) ui.openModal('win', info);
  }
});

function loadCampaignLevel(idx) {
  currentIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
  core.isDailyMode = false;
  core.loadLevel(LEVELS[currentIdx], currentIdx);
  platform.setStorage('cat_stretch_current_idx', currentIdx);
}

function loadDailyChallenge() {
  const dailyLvl = core.getDailyChallengeLevel(LEVELS);
  core.isDailyMode = true;
  core.loadLevel(dailyLvl, -1);
  if (ui) {
    const streak = core.dailyState.streak || 0;
    ui.showToast(streak > 0 ? `今日挑战 · 已连胜 ${streak} 天` : '已进入今日每日挑战', 1600);
  }
}

ui = new UIManager(safeLayout, SPRITES, {
  onSelectLevel: (idx) => loadCampaignLevel(idx),
  onNextLevel: () => {
    if (core.isDailyMode) {
      loadCampaignLevel(currentIdx);
    } else {
      loadCampaignLevel(currentIdx + 1);
    }
  },
  onToggleDaily: () => {
    if (core.isDailyMode) {
      loadCampaignLevel(currentIdx);
    } else {
      loadDailyChallenge();
    }
  },
  onHint: () => {
    const hadHighlight = core.highlightedHintNode !== -1;
    core.triggerHint();
    if (!hadHighlight && core.highlightedHintNode !== -1) {
      ui.showToast('已高亮关键猫咪，再点一次自动填满', 1800);
    }
  },
  onShare: () => {
    const lvl = core.level;
    const shared = platform.shareAppMessage({
      title: `我在《拉长猫猫》${lvl ? lvl.title : ''}拿了 ${core.getStarCount()} 星，快来一起吸猫！`,
      imageUrl: 'assets/sprites/cat_orange_happy.png'
    });
    if (!shared) ui.showToast('已触发微信好友转发', 1400);
  }
});

loadCampaignLevel(currentIdx);

function hitBoard(clientX, clientY) {
  if (!core.level) return null;
  const { cell, ox, oy } = renderer.getGeo(core.level, ui.boardRect);
  const c = Math.floor((clientX - ox) / cell);
  const r = Math.floor((clientY - oy) / cell);
  if (r < 0 || r >= core.level.rows || c < 0 || c >= core.level.cols) return null;
  return { r, c };
}

wx.onTouchStart((e) => {
  const t = e && e.touches && e.touches[0];
  if (!t) return;
  if (ui.handleTap(t.clientX, t.clientY)) return;
  if (ui.modal || core.won) return;
  const rc = hitBoard(t.clientX, t.clientY);
  if (rc) core.pointerDownCell(rc.r, rc.c);
});

wx.onTouchMove((e) => {
  const t = e && e.touches && e.touches[0];
  if (!t || !core.isDragging || ui.modal || core.won) return;
  const rc = hitBoard(t.clientX, t.clientY);
  if (rc) core.pointerMoveCell(rc.r, rc.c);
});

wx.onTouchEnd(() => core.pointerUp());
if (typeof wx.onTouchCancel === 'function') {
  wx.onTouchCancel(() => core.pointerUp());
}

let tick = 0;
function loop() {
  tick++;
  ctx.fillStyle = '#f6efe4';
  ctx.fillRect(0, 0, W, H);

  renderer.render(ctx, core, ui.boardRect, tick);
  ui.render(ctx, core, LEVELS, tick);

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
