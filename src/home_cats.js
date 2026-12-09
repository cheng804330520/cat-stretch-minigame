// home_cats.js: 「我的猫窝」全身可活动小猫养成引擎（自主巡游 + 家具物理互动 + 抚摸反馈，零 DOM、零 roundRect、零 Emoji）
const { BREEDS, roundRectPath } = require('./renderer');
const { DECOR_ITEMS } = require('./home_decor');

const DECOR_MAP = {};
DECOR_ITEMS.forEach(it => { DECOR_MAP[it.id] = it; });

// 优先按毛色对比度挑选同屏出没的 5 只猫，避免全暖色撞在一起
const CONTRAST_PRIORITY = [0, 3, 4, 2, 10, 6, 13, 1, 15, 11, 12, 5, 14, 7, 8, 9];

class HomeCatsManager {
  constructor() {
    this.cats = []; // { breedIdx, x, y, vx, vy, facing, state, targetX, targetY, targetDecorId, stateUntil, walkPhase, tailPhase, bounceUntil, heartUntil, bubbleText, bubbleUntil }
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
      [0.48, 0.68], [0.26, 0.56], [0.72, 0.62], [0.36, 0.80], [0.64, 0.78]
    ];
    desired.forEach((bIdx, i) => {
      if (existingMap.has(bIdx)) {
        const c = existingMap.get(bIdx);
        // 若所互动的家具被收起，立刻回到自由漫步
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
          stateUntil: Date.now() + 800 + i * 700,
          walkPhase: i * 1.3,
          tailPhase: i * 0.9,
          bounceUntil: 0,
          heartUntil: 0,
          bubbleText: '',
          bubbleUntil: 0
        });
      }
    });
    this.cats = nextCats;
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
      cat.targetX = Math.max(0.12, Math.min(0.88, item.anchor.fx + (Math.random() - 0.5) * 0.04));
      cat.targetY = Math.max(0.41, Math.min(0.88, item.anchor.fy + (Math.random() - 0.5) * 0.03));
      cat.state = 'walk';
      cat.stateUntil = now + 7000;
      return;
    }

    // 否则在地板自由溜达
    cat.targetDecorId = null;
    cat.targetX = 0.14 + Math.random() * 0.72;
    cat.targetY = 0.48 + Math.random() * 0.38;
    cat.state = 'walk';
    cat.stateUntil = now + 5000;
  }

  update(unlockedSet, placedDecor) {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.012, (now - this.lastUpdate) / 1000));
    this.lastUpdate = now;

    this.syncUnlocked(unlockedSet, placedDecor);

    for (const cat of this.cats) {
      cat.tailPhase += dt * (cat.state === 'interact' ? 5.2 : 3.2);

      if (cat.state === 'walk') {
        const dx = cat.targetX - cat.x;
        const dy = cat.targetY - cat.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.006) cat.facing = dx > 0 ? 1 : -1;

        const speed = 0.16; // 归一化房间坐标 / 秒
        if (dist <= speed * dt + 0.012) {
          cat.x = cat.targetX;
          cat.y = cat.targetY;
          if (cat.targetDecorId && placedDecor.has(cat.targetDecorId) && DECOR_MAP[cat.targetDecorId]) {
            const item = DECOR_MAP[cat.targetDecorId];
            cat.state = 'interact';
            cat.stateUntil = now + 3800 + Math.random() * 2600;
            cat.bubbleText = item.bubble;
            cat.bubbleUntil = now + 2600;
          } else {
            cat.state = 'idle';
            cat.targetDecorId = null;
            cat.stateUntil = now + 1800 + Math.random() * 2000;
          }
        } else {
          cat.x += (dx / dist) * speed * dt;
          cat.y += (dy / dist) * speed * dt;
          cat.walkPhase += dt * 11.5;
        }
      } else if (now >= cat.stateUntil) {
        this._pickNextGoal(cat, placedDecor, now);
      }
    }
  }

  // 点击某只小猫：开心弹跳 + 冒粉色爱心
  tapCat(breedIdx) {
    const now = Date.now();
    const cat = this.cats.find(c => c.breedIdx === breedIdx);
    if (!cat) return null;
    cat.bounceUntil = now + 320;
    cat.heartUntil = now + 1100;
    cat.bubbleText = '喵呜~ 贴贴!';
    cat.bubbleUntil = now + 1400;
    return cat;
  }

  // 点击房间空地板：唤来最近的小猫跑过来互动
  callCatTo(nx, ny) {
    if (!this.cats.length) return null;
    const tx = Math.max(0.12, Math.min(0.88, nx));
    const ty = Math.max(0.45, Math.min(0.88, ny));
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

  // 按 Y 轴深度排序渲染所有全身小猫，返回点击热区列表
  render(ctx, roomRect, renderer, activeBreedIdx) {
    const now = Date.now();
    const sorted = [...this.cats].sort((a, b) => a.y - b.y);
    const hitList = [];

    for (const cat of sorted) {
      const cx = roomRect.x + roomRect.w * cat.x;
      const cy = roomRect.y + roomRect.h * cat.y;
      const breed = BREEDS[cat.breedIdx] || BREEDS[0];
      const decor = (cat.state === 'interact' && cat.targetDecorId) ? DECOR_MAP[cat.targetDecorId] : null;
      const action = decor ? decor.action : '';

      let jumpY = 0;
      let scale = 1;
      if (now < cat.bounceUntil) {
        const p = (cat.bounceUntil - now) / 320;
        jumpY = -Math.sin(p * Math.PI) * 14;
        scale = 1 + Math.sin(p * Math.PI) * 0.12;
      } else if (action === 'jump' || action === 'play') {
        jumpY = -Math.abs(Math.sin(cat.tailPhase * 1.4)) * 7;
      }

      const isSleeping = action === 'sleep' || action === 'nap';
      const isWalking = cat.state === 'walk';
      const f = cat.facing;

      ctx.save();
      ctx.translate(cx, cy + jumpY);
      ctx.scale(scale, scale);

      // 1. 柔和地面阴影
      ctx.fillStyle = 'rgba(85, 52, 32, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 14 - jumpY * 0.6, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. 摇摆尾巴（长在身体后侧）
      const tailWag = Math.sin(cat.tailPhase) * 6;
      const tailBaseX = -f * 15;
      ctx.strokeStyle = breed.outline;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailBaseX, 2);
      ctx.quadraticCurveTo(tailBaseX - f * 11, -6 + tailWag * 0.4, tailBaseX - f * 8, -14 + tailWag);
      ctx.stroke();
      ctx.strokeStyle = breed.body;
      ctx.lineWidth = 4.2;
      ctx.stroke();

      // 3. 四条可动小腿（行走时交替迈步，互动/休息时收拢）
      const stride = isWalking ? Math.sin(cat.walkPhase) * 5.5 : 0;
      const legOffsets = [
        { x: -10, s: stride },
        { x: -3,  s: -stride },
        { x: 5,   s: -stride },
        { x: 11,  s: stride }
      ];
      if (!isSleeping) {
        legOffsets.forEach((lg, idx) => {
          const lx = lg.x * f;
          const ly = 7 + (idx % 2 === 0 ? 1 : 0);
          ctx.fillStyle = breed.outline;
          roundRectPath(ctx, lx - 3.6 + lg.s * 0.45, ly, 7.2, 10, 3.5);
          ctx.fill();
          ctx.fillStyle = (breed.pattern === 'tuxedo' || breed.pattern === 'point') ? '#fff8f0' : breed.body;
          roundRectPath(ctx, lx - 2.4 + lg.s * 0.45, ly + 1, 4.8, 8, 2.4);
          ctx.fill();
        });
      }

      // 4. 圆润毛绒身体 + 品种花纹
      const bodyW = isSleeping ? 21 : 19;
      const bodyH = isSleeping ? 12 : 12.5;
      const bodyBob = isWalking ? Math.abs(Math.sin(cat.walkPhase)) * -1.8 : Math.sin(cat.tailPhase * 0.5) * 0.7;

      ctx.fillStyle = breed.outline;
      ctx.beginPath();
      ctx.ellipse(-f * 2, 2 + bodyBob, bodyW + 1.8, bodyH + 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = breed.body;
      ctx.beginPath();
      ctx.ellipse(-f * 2, 2 + bodyBob, bodyW, bodyH, 0, 0, Math.PI * 2);
      ctx.fill();

      // 品种背部斑纹
      if (breed.pattern === 'tabby') {
        ctx.strokeStyle = breed.dark;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        [-8, -2, 4].forEach(ox => {
          ctx.beginPath();
          ctx.moveTo(-f * 2 + ox, -7 + bodyBob);
          ctx.lineTo(-f * 2 + ox - 1, -1 + bodyBob);
          ctx.stroke();
        });
      } else if (breed.pattern === 'calico') {
        ctx.fillStyle = breed.dark;
        ctx.beginPath(); ctx.ellipse(-f * 6, -3 + bodyBob, 6, 4.5, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a3d38';
        ctx.beginPath(); ctx.ellipse(f * 3, 2 + bodyBob, 5, 3.8, -0.2, 0, Math.PI * 2); ctx.fill();
      } else if (breed.pattern === 'tuxedo') {
        ctx.fillStyle = '#faf7f2';
        ctx.beginPath(); ctx.ellipse(-f * 2, 6 + bodyBob, 11, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      }

      // 身体高光
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.beginPath();
      ctx.ellipse(-f * 3, -3 + bodyBob, 11, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 5. 高清水彩猫头立绘（随朝向与呼吸轻摆）
      const headX = f * (isSleeping ? 10 : 12);
      const headY = (isSleeping ? -4 : -11) + bodyBob + (action === 'eat' || action === 'drink' ? Math.sin(cat.tailPhase * 2.2) * 3.5 : 0);
      const headSz = 38;
      const expr = (now < cat.heartUntil || cat.breedIdx === activeBreedIdx || cat.state === 'interact') ? 'happy' : 'idle';
      const sp = renderer.sprites[`${breed.id}_${expr}`] || renderer.sprites[`${breed.id}_idle`];
      if (sp && sp.complete) {
        ctx.save();
        ctx.translate(headX, headY);
        if (f < 0) ctx.scale(-1, 1);
        ctx.drawImage(sp, -headSz / 2, -headSz / 2, headSz, headSz);
        ctx.restore();
      }

      // 6. 家具互动微特效（Zzz / 磨爪火花 / 抚摸爱心）
      if (isSleeping) {
        const zOff = (now % 1600) / 1600;
        ctx.fillStyle = `rgba(124, 92, 68, ${(1 - zOff).toFixed(2)})`;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Zzz', headX + f * 12, headY - 14 - zOff * 14);
      } else if (action === 'scratch') {
        const spk = Math.sin(cat.tailPhase * 3);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(f * 18, 4); ctx.lineTo(f * 24, 1 + spk * 3);
        ctx.moveTo(f * 18, 8); ctx.lineTo(f * 25, 9 - spk * 3);
        ctx.stroke();
      }

      if (now < cat.heartUntil) {
        const hp = 1 - (cat.heartUntil - now) / 1100;
        this._drawHeart(ctx, headX, headY - 22 - hp * 16, 6.5, `rgba(244, 114, 182, ${(1 - hp).toFixed(2)})`);
      }

      // 7. 迷你互动状态气泡
      if (cat.bubbleText && now < cat.bubbleUntil) {
        const bw = Math.max(66, cat.bubbleText.length * 10.5 + 14);
        const by = headY - 34;
        ctx.fillStyle = 'rgba(255, 253, 248, 0.94)';
        roundRectPath(ctx, -bw / 2, by, bw, 19, 9.5);
        ctx.fill();
        ctx.strokeStyle = '#e5cba4';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#6e472b';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cat.bubbleText, 0, by + 9.8);
      }

      ctx.restore();

      hitList.push({
        breedIdx: cat.breedIdx,
        x: cx - 28,
        y: cy - 32,
        w: 56,
        h: 50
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
