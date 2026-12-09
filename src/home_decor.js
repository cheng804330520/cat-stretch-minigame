// home_decor.js: 「我的猫窝」6 件纯 Canvas 2D 矢量家具数据与绘制器（零 DOM、零 roundRect、零 Emoji）
const { roundRectPath } = require('./renderer');

const DECOR_ITEMS = [
  { id: 'rug',       name: '小鱼干地毯', cost: 25,  desc: '软乎乎的珊瑚绒暖地毯' },
  { id: 'scratcher', name: '波浪猫抓板', cost: 40,  desc: '解压磨爪神器，自带纸屑香' },
  { id: 'plant',     name: '龟背竹绿植', cost: 60,  desc: '窗边小森林，晒太阳必备' },
  { id: 'feeder',    name: '自动喂食器', cost: 80,  desc: '按时出粮，大橘最爱蹲点' },
  { id: 'box',       name: '快递纸箱屋', cost: 110, desc: '猫耳造型纸箱，安全感拉满' },
  { id: 'tower',     name: '豪华猫爬架', cost: 150, desc: '双层剑麻观景台，登高望远' }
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

// 在首屏「我的猫窝」房间里按层次绘制已摆放的家具
function drawRoomDecor(ctx, placedSet, roomRect) {
  const { x, y, w, h } = roomRect;
  const cx = x + w / 2;

  // 1. 底层地毯（铺在猫窝正中）
  if (placedSet.has('rug')) {
    ctx.save();
    ctx.fillStyle = '#f2b89b';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.68, w * 0.36, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e59472';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.68, w * 0.31, h * 0.125, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawMiniFish(ctx, cx, y + h * 0.68, 13, '#fff4e6');
    ctx.restore();
  }

  // 2. 左上绿植盆栽
  if (placedSet.has('plant')) {
    const px = x + w * 0.14, py = y + h * 0.36;
    ctx.save();
    // 叶子
    ctx.fillStyle = '#6da86b';
    [[-10, -20, -0.5], [0, -26, 0], [11, -19, 0.5]].forEach(([dx, dy, rot]) => {
      ctx.save();
      ctx.translate(px + dx, py + dy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    // 陶土花盆
    ctx.fillStyle = '#d98a5b';
    ctx.beginPath();
    ctx.moveTo(px - 14, py - 8);
    ctx.lineTo(px + 14, py - 8);
    ctx.lineTo(px + 10, py + 12);
    ctx.lineTo(px - 10, py + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e6a076';
    roundRectPath(ctx, px - 16, py - 12, 32, 6, 3);
    ctx.fill();
    ctx.restore();
  }

  // 3. 左侧豪华猫爬架
  if (placedSet.has('tower')) {
    const tx = x + w * 0.2, ty = y + h * 0.6;
    ctx.save();
    // 底座
    ctx.fillStyle = '#d6b48c';
    roundRectPath(ctx, tx - 28, ty + 16, 56, 10, 5);
    ctx.fill();
    // 剑麻柱
    ctx.fillStyle = '#c9a06e';
    roundRectPath(ctx, tx - 6, ty - 34, 12, 52, 4);
    ctx.fill();
    // 中层跳台
    ctx.fillStyle = '#f2dec1';
    roundRectPath(ctx, tx - 24, ty - 6, 48, 8, 4);
    ctx.fill();
    // 顶层猫窝台
    ctx.fillStyle = '#f7e7cf';
    roundRectPath(ctx, tx - 26, ty - 40, 52, 12, 6);
    ctx.fill();
    ctx.strokeStyle = '#c59d6c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // 4. 右侧快递纸箱屋
  if (placedSet.has('box')) {
    const bx = x + w * 0.81, by = y + h * 0.56;
    ctx.save();
    // 猫耳屋顶
    ctx.fillStyle = '#d8a974';
    ctx.beginPath();
    ctx.moveTo(bx - 22, by - 16); ctx.lineTo(bx - 15, by - 28); ctx.lineTo(bx - 6, by - 16);
    ctx.moveTo(bx + 6, by - 16); ctx.lineTo(bx + 15, by - 28); ctx.lineTo(bx + 22, by - 16);
    ctx.fill();
    // 纸箱本体
    ctx.fillStyle = '#e3b884';
    roundRectPath(ctx, bx - 24, by - 18, 48, 36, 6);
    ctx.fill();
    ctx.strokeStyle = '#b98852';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 拱门洞口
    ctx.fillStyle = '#6f4c31';
    ctx.beginPath();
    ctx.arc(bx, by + 6, 11, Math.PI, 0);
    ctx.lineTo(bx + 11, by + 18);
    ctx.lineTo(bx - 11, by + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 5. 左下波浪猫抓板
  if (placedSet.has('scratcher')) {
    const sx = x + w * 0.22, sy = y + h * 0.85;
    ctx.save();
    ctx.fillStyle = '#d4a36a';
    roundRectPath(ctx, sx - 26, sy - 6, 52, 13, 6);
    ctx.fill();
    ctx.strokeStyle = '#a97942';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = '#f2d3a8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy); ctx.lineTo(sx + 20, sy);
    ctx.stroke();
    ctx.restore();
  }

  // 6. 右下自动喂食器
  if (placedSet.has('feeder')) {
    const fx = x + w * 0.80, fy = y + h * 0.84;
    ctx.save();
    ctx.fillStyle = '#fffdf8';
    roundRectPath(ctx, fx - 14, fy - 24, 28, 30, 8);
    ctx.fill();
    ctx.strokeStyle = '#d5c1a5';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 粮仓窗
    ctx.fillStyle = '#e8c496';
    roundRectPath(ctx, fx - 8, fy - 18, 16, 11, 4);
    ctx.fill();
    // 食盆
    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, fx - 18, fy + 2, 36, 9, 4.5);
    ctx.fill();
    ctx.restore();
  }
}

// 商店弹窗内缩略图
function drawDecorThumb(ctx, id, cx, cy) {
  ctx.save();
  if (id === 'rug') {
    ctx.fillStyle = '#f2b89b';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMiniFish(ctx, cx, cy, 9, '#fff7ed');
  } else if (id === 'scratcher') {
    ctx.fillStyle = '#d4a36a';
    roundRectPath(ctx, cx - 19, cy - 6, 38, 12, 6);
    ctx.fill();
    ctx.strokeStyle = '#a97942';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (id === 'plant') {
    ctx.fillStyle = '#6da86b';
    ctx.beginPath(); ctx.ellipse(cx - 5, cy - 8, 5, 9, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 5, cy - 8, 5, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d98a5b';
    roundRectPath(ctx, cx - 10, cy, 20, 13, 3);
    ctx.fill();
  } else if (id === 'feeder') {
    ctx.fillStyle = '#fffdf8';
    roundRectPath(ctx, cx - 10, cy - 14, 20, 22, 5);
    ctx.fill();
    ctx.strokeStyle = '#d5c1a5';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#e88b3a';
    roundRectPath(ctx, cx - 13, cy + 5, 26, 7, 3.5);
    ctx.fill();
  } else if (id === 'box') {
    ctx.fillStyle = '#e3b884';
    roundRectPath(ctx, cx - 15, cy - 10, 30, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#6f4c31';
    ctx.beginPath(); ctx.arc(cx, cy + 6, 6.5, Math.PI, 0); ctx.lineTo(cx + 6.5, cy + 12); ctx.lineTo(cx - 6.5, cy + 12); ctx.fill();
  } else if (id === 'tower') {
    ctx.fillStyle = '#c9a06e';
    roundRectPath(ctx, cx - 3.5, cy - 12, 7, 24, 3);
    ctx.fill();
    ctx.fillStyle = '#f2dec1';
    roundRectPath(ctx, cx - 16, cy - 14, 32, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = '#d6b48c';
    roundRectPath(ctx, cx - 16, cy + 8, 32, 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

module.exports = { DECOR_ITEMS, drawMiniFish, drawRoomDecor, drawDecorThumb };
