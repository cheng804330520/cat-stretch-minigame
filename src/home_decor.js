// home_decor.js: 「我的猫窝」12 件纯 Canvas 2D 矢量互动家具数据与绘制器（零 DOM、零 roundRect、零 Emoji）
const { roundRectPath } = require('./renderer');

const DECOR_ITEMS = [
  { id: 'rug',         name: '小鱼干地毯', cost: 25,  desc: '珊瑚绒暖毯，打盹最香', anchor: { fx: 0.50, fy: 0.72 }, action: 'sleep',    bubble: '窝地毯打盹中' },
  { id: 'scratcher',   name: '波浪猫抓板', cost: 40,  desc: '解压磨爪，自带瓦楞香', anchor: { fx: 0.24, fy: 0.85 }, action: 'scratch',  bubble: '刷刷磨爪子' },
  { id: 'plant',       name: '龟背竹绿植', cost: 55,  desc: '窗边小森林，清新治愈', anchor: { fx: 0.14, fy: 0.49 }, action: 'sunbathe', bubble: '闻绿植晒太阳' },
  { id: 'feeder',      name: '自动喂食器', cost: 75,  desc: '按时出粮，大橘爱蹲点', anchor: { fx: 0.80, fy: 0.84 }, action: 'eat',      bubble: '咔嚓咔嚓干饭' },
  { id: 'box',         name: '快递纸箱屋', cost: 95,  desc: '猫耳纸箱，安全感拉满', anchor: { fx: 0.83, fy: 0.62 }, action: 'hide',     bubble: '钻箱暗中观察' },
  { id: 'tower',       name: '豪华猫爬架', cost: 130, desc: '双层剑麻台，登高望远', anchor: { fx: 0.20, fy: 0.52 }, action: 'perch',    bubble: '趴高高看风景' },
  { id: 'bed',         name: '甜甜圈猫窝', cost: 65,  desc: '奶油软垫，卷成小团子', anchor: { fx: 0.44, fy: 0.87 }, action: 'nap',      bubble: '甜甜圈呼噜睡' },
  { id: 'fountain',    name: '循环饮水机', cost: 85,  desc: '涌泉活水，咕嘟爱喝水', anchor: { fx: 0.64, fy: 0.85 }, action: 'drink',    bubble: '咕嘟咕嘟喝水' },
  { id: 'yarn_basket', name: '毛线球篮子', cost: 70,  desc: '五彩毛线，扑腾停不下', anchor: { fx: 0.36, fy: 0.56 }, action: 'play',     bubble: '扑毛线球玩耍' },
  { id: 'wand_stand',  name: '羽毛逗猫架', cost: 105, desc: '弹力羽毛，蹦跳抓个够', anchor: { fx: 0.66, fy: 0.57 }, action: 'jump',     bubble: '蹦跳抓羽毛！' },
  { id: 'heater',      name: '复古小暖炉', cost: 120, desc: '暖烘烘光晕，烤爪必备', anchor: { fx: 0.84, fy: 0.47 }, action: 'warm',     bubble: '烤暖炉烘jiojio' },
  { id: 'window_sill', name: '阳光观景窗', cost: 160, desc: '暖阳飘窗，看云看小鸟', anchor: { fx: 0.50, fy: 0.41 }, action: 'gaze',     bubble: '窗台看小鸟呀' }
];

function drawMiniFish(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color || '#f59e0b';
  ctx.beginPath();
  ctx.ellipse(size * 0.12, 0, size * 0.62, size * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-size * 0.36, 0);
  ctx.lineTo(-size * 0.85, -size * 0.36);
  ctx.lineTo(-size * 0.85, size * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.arc(size * 0.42, -size * 0.08, size * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 在「我的猫窝」放大房间中按前后景层次绘制所有已摆放的家具
function drawRoomDecor(ctx, placedSet, roomRect, tick = 0) {
  const { x, y, w, h } = roomRect;
  const cx = x + w / 2;

  // 0. 墙面中央：阳光观景窗（后景墙面）
  if (placedSet.has('window_sill')) {
    const wx = cx, wy = y + h * 0.21;
    const ww = 92, wh = 62;
    ctx.save();
    // 蓝天与白云
    ctx.fillStyle = '#cbeeff';
    roundRectPath(ctx, wx - ww / 2, wy - wh / 2, ww, wh, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(wx - 16, wy - 8, 9, 0, Math.PI * 2);
    ctx.arc(wx - 6, wy - 11, 11, 0, Math.PI * 2);
    ctx.arc(wx + 5, wy - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    // 窗格木框
    ctx.strokeStyle = '#c89b6d';
    ctx.lineWidth = 4;
    roundRectPath(ctx, wx - ww / 2, wy - wh / 2, ww, wh, 8);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(wx, wy - wh / 2); ctx.lineTo(wx, wy + wh / 2);
    ctx.moveTo(wx - ww / 2, wy + 2); ctx.lineTo(wx + ww / 2, wy + 2);
    ctx.stroke();
    // 飘窗软垫窗台
    ctx.fillStyle = '#e5bc8d';
    roundRectPath(ctx, wx - ww / 2 - 8, wy + wh / 2 - 2, ww + 16, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#f8d4b4';
    roundRectPath(ctx, wx - ww / 2 - 2, wy + wh / 2 - 6, ww + 4, 6, 3);
    ctx.fill();
    ctx.restore();
  }

  // 1. 底层地毯（铺在猫窝正中地板）
  if (placedSet.has('rug')) {
    ctx.save();
    ctx.fillStyle = '#f2b89b';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.72, w * 0.34, h * 0.145, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e59472';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.72, w * 0.29, h * 0.115, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawMiniFish(ctx, cx, y + h * 0.72, 12, '#fff4e6');
    ctx.restore();
  }

  // 2. 左上绿植盆栽
  if (placedSet.has('plant')) {
    const px = x + w * 0.13, py = y + h * 0.43;
    ctx.save();
    ctx.fillStyle = '#6da86b';
    [[-10, -21, -0.5], [0, -27, 0], [11, -20, 0.5]].forEach(([dx, dy, rot]) => {
      ctx.save();
      ctx.translate(px + dx, py + dy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#d98a5b';
    ctx.beginPath();
    ctx.moveTo(px - 13, py - 8); ctx.lineTo(px + 13, py - 8);
    ctx.lineTo(px + 9.5, py + 11); ctx.lineTo(px - 9.5, py + 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e6a076';
    roundRectPath(ctx, px - 15, py - 12, 30, 6, 3);
    ctx.fill();
    ctx.restore();
  }

  // 3. 右上复古小暖炉（带呼吸暖光晕）
  if (placedSet.has('heater')) {
    const hx = x + w * 0.85, hy = y + h * 0.44;
    const glow = 0.22 + 0.08 * Math.sin(tick * 0.08);
    ctx.save();
    ctx.fillStyle = `rgba(255, 152, 66, ${glow.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(hx, hy, 28, 0, Math.PI * 2);
    ctx.fill();
    // 机身
    ctx.fillStyle = '#d96b43';
    roundRectPath(ctx, hx - 16, hy - 14, 32, 26, 8);
    ctx.fill();
    ctx.strokeStyle = '#a84725';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 发热网面
    ctx.fillStyle = '#ffd166';
    roundRectPath(ctx, hx - 11, hy - 9, 22, 14, 5);
    ctx.fill();
    ctx.strokeStyle = '#ff922b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hx - 8, hy - 4); ctx.lineTo(hx + 8, hy - 4);
    ctx.moveTo(hx - 8, hy + 1); ctx.lineTo(hx + 8, hy + 1);
    ctx.stroke();
    // 支架脚
    ctx.fillStyle = '#7c3f2c';
    roundRectPath(ctx, hx - 12, hy + 12, 5, 5, 2); ctx.fill();
    roundRectPath(ctx, hx + 7, hy + 12, 5, 5, 2); ctx.fill();
    ctx.restore();
  }

  // 4. 左侧豪华猫爬架
  if (placedSet.has('tower')) {
    const tx = x + w * 0.19, ty = y + h * 0.62;
    ctx.save();
    ctx.fillStyle = '#d6b48c';
    roundRectPath(ctx, tx - 26, ty + 18, 52, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = '#c9a06e';
    roundRectPath(ctx, tx - 5.5, ty - 34, 11, 54, 4);
    ctx.fill();
    ctx.fillStyle = '#f2dec1';
    roundRectPath(ctx, tx - 22, ty - 5, 44, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#f7e7cf';
    roundRectPath(ctx, tx - 25, ty - 40, 50, 11, 5.5);
    ctx.fill();
    ctx.strokeStyle = '#c59d6c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // 5. 中左毛线球篮子
  if (placedSet.has('yarn_basket')) {
    const yx = x + w * 0.36, yy = y + h * 0.54;
    ctx.save();
    // 毛线球
    [['#f472b6', -6, -7, 7], ['#60a5fa', 6, -6, 6.5], ['#fbbf24', 0, -10, 6]].forEach(([col, dx, dy, r]) => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(yx + dx, yy + dy, r, 0, Math.PI * 2); ctx.fill();
    });
    // 藤编篮子
    ctx.fillStyle = '#d4a36a';
    roundRectPath(ctx, yx - 16, yy - 4, 32, 15, 6);
    ctx.fill();
    ctx.strokeStyle = '#a97942';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  // 6. 中右羽毛逗猫架（带轻摇动画）
  if (placedSet.has('wand_stand')) {
    const wx = x + w * 0.66, wy = y + h * 0.56;
    const sway = Math.sin(tick * 0.07) * 5;
    ctx.save();
    ctx.fillStyle = '#d9b589';
    ctx.beginPath(); ctx.ellipse(wx, wy + 8, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8b5e3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx, wy + 7);
    ctx.quadraticCurveTo(wx + 4, wy - 16, wx + 12 + sway * 0.4, wy - 24);
    ctx.stroke();
    // 垂线与彩色羽毛
    ctx.strokeStyle = '#c4a484';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(wx + 12 + sway * 0.4, wy - 24);
    ctx.lineTo(wx + 12 + sway, wy - 6);
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath(); ctx.ellipse(wx + 12 + sway, wy - 4, 5, 8, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.ellipse(wx + 9 + sway, wy - 3, 3.5, 6, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 7. 右侧快递纸箱屋
  if (placedSet.has('box')) {
    const bx = x + w * 0.84, by = y + h * 0.63;
    ctx.save();
    ctx.fillStyle = '#d8a974';
    ctx.beginPath();
    ctx.moveTo(bx - 20, by - 14); ctx.lineTo(bx - 13, by - 25); ctx.lineTo(bx - 5, by - 14);
    ctx.moveTo(bx + 5, by - 14); ctx.lineTo(bx + 13, by - 25); ctx.lineTo(bx + 20, by - 14);
    ctx.fill();
    ctx.fillStyle = '#e3b884';
    roundRectPath(ctx, bx - 22, by - 16, 44, 33, 6);
    ctx.fill();
    ctx.strokeStyle = '#b98852';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#6f4c31';
    ctx.beginPath();
    ctx.arc(bx, by + 5, 10, Math.PI, 0);
    ctx.lineTo(bx + 10, by + 17);
    ctx.lineTo(bx - 10, by + 17);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 8. 左下波浪猫抓板
  if (placedSet.has('scratcher')) {
    const sx = x + w * 0.21, sy = y + h * 0.87;
    ctx.save();
    ctx.fillStyle = '#d4a36a';
    roundRectPath(ctx, sx - 24, sy - 6, 48, 12, 6);
    ctx.fill();
    ctx.strokeStyle = '#a97942';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.strokeStyle = '#f2d3a8';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sx - 18, sy); ctx.lineTo(sx + 18, sy); ctx.stroke();
    ctx.restore();
  }

  // 9. 中下甜甜圈猫窝
  if (placedSet.has('bed')) {
    const bx = x + w * 0.44, by = y + h * 0.88;
    ctx.save();
    ctx.fillStyle = '#f6c8a8';
    ctx.beginPath(); ctx.ellipse(bx, by, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2a378';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#fff1e2';
    ctx.beginPath(); ctx.ellipse(bx, by + 1, 14, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 10. 右中下循环饮水机（带水波纹）
  if (placedSet.has('fountain')) {
    const wx = x + w * 0.64, wy = y + h * 0.87;
    const ripple = (tick % 40) / 40;
    ctx.save();
    ctx.fillStyle = '#e0f2fe';
    roundRectPath(ctx, wx - 16, wy - 6, 32, 15, 7);
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.ellipse(wx, wy - 4, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // 涌泉小花嘴
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(wx, wy - 7, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${(1 - ripple).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(wx, wy - 4, 3 + ripple * 8, 1.5 + ripple * 2.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 11. 右下自动喂食器
  if (placedSet.has('feeder')) {
    const fx = x + w * 0.83, fy = y + h * 0.86;
    ctx.save();
    ctx.fillStyle = '#fffdf8';
    roundRectPath(ctx, fx - 13, fy - 22, 26, 28, 7);
    ctx.fill();
    ctx.strokeStyle = '#d5c1a5';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#e8c496';
    roundRectPath(ctx, fx - 7.5, fy - 16, 15, 10, 3.5);
    ctx.fill();
    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, fx - 16, fy + 2, 32, 8.5, 4);
    ctx.fill();
    ctx.restore();
  }
}

// 商店弹窗内 12 件家具缩略图
function drawDecorThumb(ctx, id, cx, cy) {
  ctx.save();
  if (id === 'rug') {
    ctx.fillStyle = '#f2b89b';
    ctx.beginPath(); ctx.ellipse(cx, cy, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    drawMiniFish(ctx, cx, cy, 9, '#fff7ed');
  } else if (id === 'scratcher') {
    ctx.fillStyle = '#d4a36a';
    roundRectPath(ctx, cx - 19, cy - 6, 38, 12, 6); ctx.fill();
    ctx.strokeStyle = '#a97942'; ctx.lineWidth = 1.4; ctx.stroke();
  } else if (id === 'plant') {
    ctx.fillStyle = '#6da86b';
    ctx.beginPath(); ctx.ellipse(cx - 5, cy - 8, 5, 9, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 5, cy - 8, 5, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d98a5b';
    roundRectPath(ctx, cx - 10, cy, 20, 13, 3); ctx.fill();
  } else if (id === 'feeder') {
    ctx.fillStyle = '#fffdf8';
    roundRectPath(ctx, cx - 10, cy - 14, 20, 22, 5); ctx.fill();
    ctx.strokeStyle = '#d5c1a5'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, cx - 13, cy + 5, 26, 7, 3.5); ctx.fill();
  } else if (id === 'box') {
    ctx.fillStyle = '#e3b884';
    roundRectPath(ctx, cx - 15, cy - 10, 30, 22, 4); ctx.fill();
    ctx.fillStyle = '#6f4c31';
    ctx.beginPath(); ctx.arc(cx, cy + 6, 6.5, Math.PI, 0); ctx.lineTo(cx + 6.5, cy + 12); ctx.lineTo(cx - 6.5, cy + 12); ctx.fill();
  } else if (id === 'tower') {
    ctx.fillStyle = '#c9a06e';
    roundRectPath(ctx, cx - 3.5, cy - 12, 7, 24, 3); ctx.fill();
    ctx.fillStyle = '#f2dec1';
    roundRectPath(ctx, cx - 16, cy - 14, 32, 7, 3.5); ctx.fill();
    ctx.fillStyle = '#d6b48c';
    roundRectPath(ctx, cx - 16, cy + 8, 32, 6, 3); ctx.fill();
  } else if (id === 'bed') {
    ctx.fillStyle = '#f6c8a8';
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1e2';
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 11, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'fountain') {
    ctx.fillStyle = '#e0f2fe';
    roundRectPath(ctx, cx - 15, cy - 4, 30, 14, 6); ctx.fill();
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.ellipse(cx, cy - 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy - 5, 3, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'yarn_basket') {
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(cx - 5, cy - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.arc(cx + 5, cy - 4, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4a36a';
    roundRectPath(ctx, cx - 14, cy - 1, 28, 13, 5); ctx.fill();
  } else if (id === 'wand_stand') {
    ctx.fillStyle = '#d9b589';
    ctx.beginPath(); ctx.ellipse(cx - 4, cy + 10, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8b5e3c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 4, cy + 9); ctx.quadraticCurveTo(cx, cy - 12, cx + 10, cy - 12); ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath(); ctx.ellipse(cx + 10, cy - 3, 4.5, 7, 0.25, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'heater') {
    ctx.fillStyle = '#d96b43';
    roundRectPath(ctx, cx - 13, cy - 11, 26, 22, 6); ctx.fill();
    ctx.fillStyle = '#ffd166';
    roundRectPath(ctx, cx - 8, cy - 6, 16, 11, 4); ctx.fill();
  } else if (id === 'window_sill') {
    ctx.fillStyle = '#cbeeff';
    roundRectPath(ctx, cx - 16, cy - 12, 32, 22, 4); ctx.fill();
    ctx.strokeStyle = '#c89b6d'; ctx.lineWidth = 2.5;
    roundRectPath(ctx, cx - 16, cy - 12, 32, 22, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 10); ctx.moveTo(cx - 16, cy - 1); ctx.lineTo(cx + 16, cy - 1); ctx.stroke();
  }
  ctx.restore();
}

module.exports = { DECOR_ITEMS, drawMiniFish, drawRoomDecor, drawDecorThumb };
