// home_cats.js: 「我的猫窝」手绘水彩全身小猫养成引擎（统一画风全身立绘 + 自主巡游 + 家具互动 + 防重叠间距）
// 严格零 DOM、零原生 ctx.roundRect、零系统 Emoji
const { BREEDS, roundRectPath } = require('./renderer');
const { DECOR_ITEMS } = require('./home_decor');

const DECOR_MAP = {};
DECOR_ITEMS.forEach(it => { DECOR_MAP[it.id] = it; });

// 优先按毛色对比度挑选同屏出没的 5 只猫，视觉层次更丰富
const CONTRAST_PRIORITY = [0, 3, 4, 2, 10, 6, 13, 1, 15, 11, 12, 5, 14, 7, 8, 9];

class HomeCatsManager {
  constructor() {
    this.cats = [];
    this.lastUpdate = Date.now();
    this.maxCats = 5;
  }

  _pickDisplayBreeds(unlockedSet) {
    const unlocked = [...unlockedSet];
    if (!unlocked.length) return [0];
    const picked = [];
    for (const idx of CONTRAST_PRIORITY) {
      if (unlockedSet.has(idx)) {
        picked.push(idx);
        if (picked.length >= this.maxCats) break;
      }
    }
    return picked;
  }

  syncUnlocked(unlockedSet, placedDecor) {
    const desired = this._pickDisplayBreeds(unlockedSet);
    const existingMap = new Map(this.cats.map(c => [c.breedIdx, c]));
    const nextCats = [];
    const initSpots = [
      [0.50, 0.70], [0.22, 0.56], [0.78, 0.60], [0.30, 0.84], [0.70, 0.82]
    ];
    desired.forEach((bIdx, i) => {
      if (existingMap.has(bIdx)) {
        const c = existingMap.get(bIdx);
        if (c.targetDecorId && !placedDecor.has(c.targetDecorId)) {
          c.targetDecorId = null;
          c.state = 'idle';
          c.stateUntil = Date.now() + 600;
        }
        nextCats.push(c);
      } else {
        const sp = initSpots[i % initSpots.length];
        nextCats.push({
          breedIdx: bIdx,
          x: sp[0],
          y: sp[1],
          facing: i % 2 === 0 ? 1 : -1,
          state: 'idle',
          targetX: sp[0],
          targetY: sp[1],
          targetDecorId: null,
          stateUntil: Date.now() + 900 + i * 700,
          walkPhase: i * 1.4,
          animPhase: i * 0.9,
          bounceUntil: 0,
          heartUntil: 0,
          bubbleText: '',
          bubbleUntil: 0
        });
      }
    });
    this.cats = nextCats;
  }

  _isSpotCrowded(cat, tx, ty) {
    return this.cats.some(other => other !== cat && Math.hypot(other.targetX - tx, other.targetY - ty) < 0.16);
  }

  _pickNextGoal(cat, placedDecor, now) {
    const occupiedDecor = new Set(
      this.cats.filter(c => c !== cat && c.targetDecorId).map(c => c.targetDecorId)
    );
    const availDecor = [...placedDecor].filter(id => DECOR_MAP[id] && !occupiedDecor.has(id));

    // 72% 概率主动走向一件空闲的已摆放家具进行互动
    if (availDecor.length > 0 && Math.random() < 0.72) {
      const pickId = availDecor[Math.floor(Math.random() * availDecor.length)];
      const item = DECOR_MAP[pickId];
      cat.targetDecorId = pickId;
      cat.targetX = Math.max(0.13, Math.min(0.87, item.anchor.fx));
      cat.targetY = Math.max(0.43, Math.min(0.88, item.anchor.fy));
      cat.state = 'walk';
      cat.stateUntil = now + 7000;
      return;
    }

    // 否则在地板找一个不与其他猫重叠的空位自由溜达
    cat.targetDecorId = null;
    let tx = 0.5, ty = 0.68;
    for (let tries = 0; tries < 8; tries++) {
      tx = 0.14 + Math.random() * 0.72;
      ty = 0.48 + Math.random() * 0.38;
      if (!this._isSpotCrowded(cat, tx, ty)) break;
    }
    cat.targetX = tx;
    cat.targetY = ty;
    cat.state = 'walk';
    cat.stateUntil = now + 5000;
  }

  update(unlockedSet, placedDecor) {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.012, (now - this.lastUpdate) / 1000));
    this.lastUpdate = now;

    this.syncUnlocked(unlockedSet, placedDecor);

    for (const cat of this.cats) {
      cat.animPhase += dt * (cat.state === 'interact' ? 4.4 : 2.6);

      if (cat.state === 'walk') {
        const dx = cat.targetX - cat.x;
        const dy = cat.targetY - cat.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.008) cat.facing = dx > 0 ? 1 : -1;

        const speed = 0.145;
        if (dist <= speed * dt + 0.012) {
          cat.x = cat.targetX;
          cat.y = cat.targetY;
          if (cat.targetDecorId && placedDecor.has(cat.targetDecorId) && DECOR_MAP[cat.targetDecorId]) {
            const item = DECOR_MAP[cat.targetDecorId];
            cat.state = 'interact';
            cat.stateUntil = now + 4000 + Math.random() * 2600;
            cat.bubbleText = item.bubble;
            cat.bubbleUntil = now + 2600;
          } else {
            cat.state = 'idle';
            cat.targetDecorId = null;
            cat.stateUntil = now + 2000 + Math.random() * 2200;
          }
        } else {
          cat.x += (dx / dist) * speed * dt;
          cat.y += (dy / dist) * speed * dt;
          cat.walkPhase += dt * 11.0;
        }
      } else if (now >= cat.stateUntil) {
        this._pickNextGoal(cat, placedDecor, now);
      }
    }
  }

  tapCat(breedIdx) {
    const now = Date.now();
    const cat = this.cats.find(c => c.breedIdx === breedIdx);
    if (!cat) return null;
    cat.bounceUntil = now + 340;
    cat.heartUntil = now + 1100;
    cat.bubbleText = '喵呜~ 贴贴!';
    cat.bubbleUntil = now + 1400;
    return cat;
  }

  callCatTo(nx, ny) {
    if (!this.cats.length) return null;
    const tx = Math.max(0.13, Math.min(0.87, nx));
    const ty = Math.max(0.46, Math.min(0.88, ny));
    let best = this.cats[0];
    let bestD = Infinity;
    for (const c of this.cats) {
      const d = Math.hypot(c.x - tx, c.y - ty);
      if (d < bestD) { bestD = d; best = c; }
    }
    best.targetDecorId = null;
    best.targetX = tx;
    best.targetY = ty;
    best.state = 'walk';
    best.stateUntil = Date.now() + 5000;
    best.bubbleText = '哒哒哒跑过来!';
    best.bubbleUntil = Date.now() + 1300;
    return best;
  }

  // 使用统一手绘水彩全身立绘按 Y 轴深度渲染（含步态摇摆、呼吸起伏、家具互动微动效）
  render(ctx, roomRect, renderer) {
    const now = Date.now();
    const sorted = [...this.cats].sort((a, b) => a.y - b.y);
    const hitList = [];

    for (const cat of sorted) {
      const cx = roomRect.x + roomRect.w * cat.x;
      const cy = roomRect.y + roomRect.h * cat.y;
      const breed = BREEDS[cat.breedIdx] || BREEDS[0];
      const decor = (cat.state === 'interact' && cat.targetDecorId) ? DECOR_MAP[cat.targetDecorId] : null;
      const action = decor ? decor.action : '';
      const isWalking = cat.state === 'walk';
      const isSleeping = action === 'sleep' || action === 'nap';
      const f = cat.facing;

      // 动画变换参数：自然 Q 弹的走路小碎步 / 休息轻呼吸 / 干饭低头 / 玩耍蹦跳
      let hopY = 0;
      let rot = 0;
      let sx = 1;
      let sy = 1;

      if (now < cat.bounceUntil) {
        const p = (cat.bounceUntil - now) / 340;
        const s = Math.sin(p * Math.PI);
        hopY = -s * 14;
        sx = 1 + s * 0.08;
        sy = 1 + s * 0.12;
      } else if (isWalking) {
        hopY = -Math.abs(Math.sin(cat.walkPhase)) * 5.2;
        rot = Math.sin(cat.walkPhase) * 0.075;
        const sq = Math.sin(cat.walkPhase * 2) * 0.032;
        sx = 1 + sq;
        sy = 1 - sq;
      } else if (isSleeping) {
        const br = Math.sin(cat.animPhase * 0.7) * 0.035;
        sx = 1.04 + br;
        sy = 0.92 - br;
        hopY = 3;
      } else if (action === 'eat' || action === 'drink') {
        rot = f * (0.09 + Math.sin(cat.animPhase * 2.2) * 0.06);
        hopY = 1;
      } else if (action === 'jump' || action === 'play') {
        hopY = -Math.abs(Math.sin(cat.animPhase * 1.7)) * 8;
        rot = Math.sin(cat.animPhase * 1.7) * 0.06;
      } else if (action === 'scratch') {
        rot = Math.sin(cat.animPhase * 3.0) * 0.06;
        sx = 1.03;
      } else {
        // 站立轻呼吸
        const br = Math.sin(cat.animPhase * 0.9) * 0.022;
        sx = 1 - br * 0.5;
        sy = 1 + br;
      }

      const spriteSize = 72;

      ctx.save();
      // 1. 柔和地面阴影（不随猫跳跃翻转）
      ctx.fillStyle = 'rgba(92, 59, 40, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 25 * (1 - Math.abs(hopY) * 0.012), 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. 绘制手绘水彩全身小猫（以脚底为变换锚点，步态更自然）
      ctx.save();
      ctx.translate(cx, cy + 16 + hopY);
      ctx.rotate(rot);
      ctx.scale(f * sx, sy);

      const sp = renderer.sprites[`body_${breed.id}`] || renderer.sprites[`${breed.id}_happy`] || renderer.sprites[`${breed.id}_idle`];
      if (sp && sp.complete) {
        ctx.drawImage(sp, -spriteSize / 2, -spriteSize + 6, spriteSize, spriteSize);
      }
      ctx.restore();

      // 3. 互动微特效（Zzz / 磨爪金星 / 抚摸粉色爱心）
      if (isSleeping) {
        const zOff = (now % 1700) / 1700;
        ctx.fillStyle = `rgba(124, 92, 68, ${(1 - zOff).toFixed(2)})`;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Zzz', cx + f * 18, cy - 26 - zOff * 14);
      } else if (action === 'scratch') {
        const spk = Math.sin(cat.animPhase * 3.2);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + f * 24, cy + 2); ctx.lineTo(cx + f * 31, cy - 2 + spk * 3);
        ctx.moveTo(cx + f * 24, cy + 8); ctx.lineTo(cx + f * 31, cy + 10 - spk * 3);
        ctx.stroke();
      }

      if (now < cat.heartUntil) {
        const hp = 1 - (cat.heartUntil - now) / 1100;
        this._drawHeart(ctx, cx + f * 8, cy - 34 - hp * 16, 7, `rgba(244, 114, 182, ${(1 - hp).toFixed(2)})`);
      }

      // 4. 迷你互动状态气泡
      if (cat.bubbleText && now < cat.bubbleUntil) {
        const bw = Math.max(68, cat.bubbleText.length * 10.5 + 14);
        const by = cy - 54 + hopY * 0.4;
        ctx.fillStyle = 'rgba(255, 253, 248, 0.95)';
        roundRectPath(ctx, cx - bw / 2, by, bw, 19, 9.5);
        ctx.fill();
        ctx.strokeStyle = '#e5cba4';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#6e472b';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cat.bubbleText, cx, by + 9.8);
      }

      ctx.restore();

      hitList.push({
        breedIdx: cat.breedIdx,
        x: cx - 32,
        y: cy - 42,
        w: 64,
        h: 60
      });
    }
    return hitList;
  }

  _drawHeart(ctx, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.65);
    ctx.bezierCurveTo(-r * 1.1, -r * 0.1, -r * 0.8, -r * 1.1, 0, -r * 0.35);
    ctx.bezierCurveTo(r * 0.8, -r * 1.1, r * 1.1, -r * 0.1, 0, r * 0.65);
    ctx.fill();
    ctx.restore();
  }
}

module.exports = HomeCatsManager;
