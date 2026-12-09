// AudioEngine: 纯 WebAudio 治愈系木琴/马林巴合成音效 + 轻柔八音盒 BGM（零外部音频包体）
class AudioEngine {
  constructor(platform) {
    this.platform = platform;
    this.ctx = null;
    this.enabled = platform.getStorage('cat_stretch_sound', true);
    this.unlocked = false;
    this.bgmTimer = null;
    this.bgmStep = 0;

    // 温暖 C 大调五声音阶 (C5, D5, E5, G5, A5, C6, D6, E6)
    this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    // 轻柔治愈八音盒旋律（null 表示休止符）
    this.bgmMelody = [
      392.0, 523.25, 659.25, null,
      587.33, 523.25, 440.0, null,
      392.0, 440.0, 523.25, 659.25,
      587.33, null, 523.25, null
    ];
  }

  _ensureCtx() {
    if (!this.ctx) {
      this.ctx = this.platform.createAudioContext();
    }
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

  // 每拉长 1 格：温暖马林巴递增爬音 + 轻泛音
  playStep(len) {
    const idx = Math.min(Math.max(0, (len || 2) - 2), this.scale.length - 1);
    const f = this.scale[idx];
    this._tone(f, f * 1.015, 0.11, 'triangle', 0.14);
    this._tone(f * 2, f * 2.01, 0.055, 'sine', 0.045);
    this.platform.vibrate('light');
  }

  // 回退 / 一键收回：Q 弹下行“啵”声
  playBack() {
    this._tone(360, 235, 0.085, 'sine', 0.10);
  }

  // 单只猫刚好达标：温暖大三和弦 + 轻快尾音
  playNodeComplete() {
    this._tone(523.25, 523.25, 0.14, 'triangle', 0.13, 0);
    this._tone(659.25, 659.25, 0.16, 'triangle', 0.12, 0.045);
    this._tone(783.99, 880.0, 0.22, 'sine', 0.11, 0.09);
    this.platform.vibrate('medium');
  }

  // 拖拽冲突：低沉短闷响
  playBump() {
    this._tone(165, 110, 0.11, 'triangle', 0.11);
    this.platform.vibrate('light');
  }

  // 睡猫唤醒：清亮双铃音
  playWake() {
    this._tone(659.25, 665, 0.13, 'sine', 0.12, 0);
    this._tone(987.77, 1046.5, 0.22, 'sine', 0.12, 0.09);
    this.platform.vibrate('light');
  }

  // 钻过猫隧道：轻盈上扬滑音“咻~”
  playPortal() {
    this._tone(340, 860, 0.18, 'sine', 0.13, 0);
    this._tone(680, 1046.5, 0.14, 'triangle', 0.07, 0.06);
    this.platform.vibrate('light');
  }

  // 过关欢呼：治愈上行琶音和弦
  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this._tone(f, f * 1.01, 0.34, 'triangle', 0.13, i * 0.075);
    });
    this.platform.vibrate('medium');
  }

  // 轻点 UI 按钮
  playClick() {
    this._tone(480, 560, 0.055, 'sine', 0.07);
  }

  startBgm() {
    if (this.bgmTimer || !this.enabled) return;
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.unlocked) return;
      const f = this.bgmMelody[this.bgmStep % this.bgmMelody.length];
      this.bgmStep += 1;
      if (f) {
        this._tone(f, f, 0.36, 'sine', 0.022);
      }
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
