// PlatformAdapter: 微信小游戏原生 wx.* API 适配层（零 DOM 依赖）
class PlatformAdapter {
  constructor() {
    this.isWX = typeof wx !== 'undefined' && typeof wx.getSystemInfoSync === 'function';
    this.soundEnabled = true;
    this.adUnitId = ''; // 上线前填入微信激励视频广告位 ID
    this.rewardedAd = null;
    this.audioCtx = null;
    this.pentatonic = [349.23, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

    if (this.isWX && typeof wx.showShareMenu === 'function') {
      try {
        wx.showShareMenu({
          withShareTicket: true,
          menus: ['shareAppMessage', 'shareTimeline']
        });
      } catch (_) {}
    }
  }

  getSystemInfo() {
    if (this.isWX) {
      try {
        return wx.getSystemInfoSync();
      } catch (_) {}
    }
    return {
      windowWidth: 390,
      windowHeight: 844,
      pixelRatio: 2,
      statusBarHeight: 44,
      safeArea: { top: 44, bottom: 810, left: 0, right: 390, width: 390, height: 766 }
    };
  }

  getMenuButtonBoundingClientRect() {
    if (this.isWX && typeof wx.getMenuButtonBoundingClientRect === 'function') {
      try {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) return rect;
      } catch (_) {}
    }
    const sys = this.getSystemInfo();
    const top = (sys.statusBarHeight || 20) + 6;
    return {
      top,
      bottom: top + 32,
      left: sys.windowWidth - 94,
      right: sys.windowWidth - 7,
      width: 87,
      height: 32
    };
  }

  getSafeLayout() {
    const sys = this.getSystemInfo();
    const menu = this.getMenuButtonBoundingClientRect();
    const W = sys.windowWidth || 390;
    const H = sys.windowHeight || 844;
    const safeTop = Math.max(sys.statusBarHeight || 20, (sys.safeArea && sys.safeArea.top) || 0);
    const safeBottom = sys.safeArea && sys.safeArea.bottom ? Math.max(0, H - sys.safeArea.bottom) : 16;
    return {
      W,
      H,
      DPR: Math.min(sys.pixelRatio || 2, 2),
      safeTop,
      safeBottom,
      capsuleTop: menu.top,
      capsuleBottom: menu.bottom,
      capsuleLeft: menu.left,
      capsuleRight: menu.right,
      capsuleHeight: menu.height
    };
  }

  createImage(src) {
    if (this.isWX && typeof wx.createImage === 'function') {
      const img = wx.createImage();
      img.src = src;
      return img;
    }
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = src;
      return img;
    }
    return { src, complete: false, width: 0, height: 0 };
  }

  getStorage(key, fallback) {
    try {
      if (this.isWX && typeof wx.getStorageSync === 'function') {
        const raw = wx.getStorageSync(key);
        return raw ? JSON.parse(raw) : fallback;
      }
    } catch (_) {}
    return fallback;
  }

  setStorage(key, value) {
    try {
      const str = JSON.stringify(value);
      if (this.isWX && typeof wx.setStorageSync === 'function') {
        wx.setStorageSync(key, str);
      }
    } catch (_) {}
  }

  vibrate(type = 'light') {
    try {
      if (this.isWX && typeof wx.vibrateShort === 'function') {
        wx.vibrateShort({ type });
      }
    } catch (_) {}
  }

  showRewardedVideoAd(onReward) {
    if (this.isWX && this.adUnitId && typeof wx.createRewardedVideoAd === 'function') {
      if (!this.rewardedAd) {
        this.rewardedAd = wx.createRewardedVideoAd({ adUnitId: this.adUnitId });
      }
      const onClose = (res) => {
        this.rewardedAd.offClose(onClose);
        onReward(!!(res && res.isEnded));
      };
      this.rewardedAd.onClose(onClose);
      this.rewardedAd.show().catch(() => {
        this.rewardedAd.load().then(() => this.rewardedAd.show()).catch(() => onReward(false));
      });
    } else {
      // 无 adUnitId 时走开发环境模拟通过回调，方便真机前调试
      onReward(true);
    }
  }

  showRewardedAd(onReward) {
    return this.showRewardedVideoAd(onReward);
  }

  shareAppMessage(opts) {
    const payload = Object.assign({
      title: '拉长猫猫 · 把整个房间铺满软乎乎的猫咪！',
      imageUrl: 'assets/sprites/cat_orange_happy.png'
    }, opts || {});
    if (this.isWX && typeof wx.shareAppMessage === 'function') {
      try {
        wx.shareAppMessage(payload);
        return true;
      } catch (_) {}
    }
    return false;
  }

  _initAudio() {
    if (!this.audioCtx) {
      if (this.isWX && typeof wx.createWebAudioContext === 'function') {
        this.audioCtx = wx.createWebAudioContext();
      } else if (typeof AudioContext !== 'undefined') {
        this.audioCtx = new AudioContext();
      }
    }
  }

  playTone(f0, f1, dur = 0.09, type = 'sine', vol = 0.14) {
    if (!this.soundEnabled) return;
    try {
      this._initAudio();
      if (!this.audioCtx) return;
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (_) {}
  }

  sfxStep(len) {
    const f = this.pentatonic[Math.min(Math.max(0, len - 2), this.pentatonic.length - 1)];
    this.playTone(f, f * 1.09, 0.095, 'triangle', 0.15);
    this.vibrate('light');
  }
  sfxBack() { this.playTone(300, 230, 0.075, 'sine', 0.1); }
  sfxCompleteNode() {
    this.playTone(540, 820, 0.11, 'sine', 0.14);
    setTimeout(() => this.playTone(820, 620, 0.14, 'triangle', 0.12), 95);
    this.vibrate('medium');
  }
  sfxBump() { this.playTone(170, 120, 0.12, 'sawtooth', 0.08); this.vibrate('light'); }
  sfxWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 1.03, 0.28, 'triangle', 0.14), i * 75);
    });
    this.vibrate('medium');
  }
}

module.exports = PlatformAdapter;
