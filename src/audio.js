// AudioEngine: 纯 WebAudio 治愈系木琴/马林巴合成音效 + 轻柔八音盒 BGM（v1.3 含滑冰、开关门与购买音效）
class AudioEngine {
  constructor(platform) {
    this.platform = platform;
    this.ctx = null;
    this.enabled = platform.getStorage('cat_stretch_sound', true);
    this.unlocked = false;
    this.bgmTimer = null;
    this.bgmStep = 0;

    this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    this.bgmMelody = [
      392.0, 523.25, 659.25, null,
      587.33, 523.25, 440.0, null,
      392.0, 440.0, 523.25, 659.25,
      587.33, null, 523.25, null
    ];
  }

  _ensureCtx() {
    if (!this.ctx) this.ctx = this.platform.createAudioContext();
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      try { this.ctx.resume(); } catch (_) {}
    }
    return this.ctx;
  }

  unlock() {
    if (this.unlocked) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.unlocked = true;
    if (this.enabled) this.startBgm();
  }

  toggle() {
    this.enabled = !this.enabled;
    this.platform.setStorage('cat_stretch_sound', this.enabled);
    if (this.enabled) {
      this._ensureCtx();
      this.unlocked = true;
      this.startBgm();
      this.playStep(3);
    } else {
      this.stopBgm();
    }
    return this.enabled;
  }

  _tone(f0, f1, dur, type, vol, delay = 0) {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
      }
      gain.gain.setValueAtTime(0.0008, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.025);
    } catch (_) {}
  }

  playStep(len) {
    const idx = Math.min(Math.max(0, (len || 2) - 2), this.scale.length - 1);
    const f = this.scale[idx];
    this._tone(f, f * 1.015, 0.11, 'triangle', 0.14);
    this._tone(f * 2, f * 2.01, 0.055, 'sine', 0.045);
    this.platform.vibrate('light');
  }

  playBack() {
    this._tone(360, 235, 0.085, 'sine', 0.10);
  }

  playNodeComplete() {
    this._tone(523.25, 523.25, 0.14, 'triangle', 0.13, 0);
    this._tone(659.25, 659.25, 0.16, 'triangle', 0.12, 0.045);
    this._tone(783.99, 880.0, 0.22, 'sine', 0.11, 0.09);
    this.platform.vibrate('medium');
  }

  playBump() {
    this._tone(165, 110, 0.11, 'triangle', 0.11);
    this.platform.vibrate('light');
  }

  playWake() {
    this._tone(659.25, 665, 0.13, 'sine', 0.12, 0);
    this._tone(987.77, 1046.5, 0.22, 'sine', 0.12, 0.09);
    this.platform.vibrate('light');
  }

  playPortal() {
    this._tone(340, 860, 0.18, 'sine', 0.13, 0);
    this._tone(680, 1046.5, 0.14, 'triangle', 0.07, 0.06);
    this.platform.vibrate('light');
  }

  // 滑溜冰面：晶莹清脆上扬滑音
  playIce() {
    this._tone(780, 1280, 0.19, 'sine', 0.11, 0);
    this._tone(1174.66, 1567.98, 0.15, 'triangle', 0.07, 0.05);
    this.platform.vibrate('light');
  }

  // 猫爪开关踩下：清脆咔哒 + 解锁音
  playSwitch() {
    this._tone(440, 660, 0.09, 'triangle', 0.13, 0);
    this._tone(880, 1046.5, 0.16, 'sine', 0.11, 0.06);
    this.platform.vibrate('medium');
  }

  // 购买摆放家具：轻快奖励叮咚
  playBuy() {
    this._tone(587.33, 587.33, 0.12, 'triangle', 0.13, 0);
    this._tone(880.0, 1174.66, 0.24, 'sine', 0.14, 0.08);
    this.platform.vibrate('medium');
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this._tone(f, f * 1.01, 0.34, 'triangle', 0.13, i * 0.075);
    });
    this.platform.vibrate('medium');
  }


  // 沿路吃到金小鱼干：清脆金币叮当
  playPickup() {
    this._tone(987.77, 1318.51, 0.11, 'sine', 0.13, 0);
    this._tone(1318.51, 1567.98, 0.16, 'triangle', 0.10, 0.055);
    this.platform.vibrate('light');
  }

  // 连续不撤回拉满 Combo 升调和弦
  playCombo(combo) {
    const shift = Math.pow(1.06, Math.min(6, Math.max(0, (combo || 2) - 2)));
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, i) => {
      this._tone(f * shift, f * shift * 1.01, 0.18, 'triangle', 0.12, i * 0.045);
    });
    this.platform.vibrate('medium');
  }

  // 最后一只猫绝杀自动吸入滑音
  playSlurp(stepIdx) {
    const f = this.scale[Math.min(stepIdx % this.scale.length, this.scale.length - 1)] * 1.12;
    this._tone(f, f * 1.06, 0.085, 'sine', 0.11, 0);
  }

  playClick() {
    this._tone(480, 560, 0.055, 'sine', 0.07);
  }

  startBgm() {
    if (this.bgmTimer || !this.enabled) return;
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.unlocked) return;
      const f = this.bgmMelody[this.bgmStep % this.bgmMelody.length];
      this.bgmStep += 1;
      if (f) this._tone(f, f, 0.36, 'sine', 0.022);
    }, 540);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

module.exports = AudioEngine;
