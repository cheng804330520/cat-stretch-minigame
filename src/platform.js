// PlatformAdapter: 微信小游戏原生 wx.* API 适配层（零 DOM 依赖）
class PlatformAdapter {
  constructor() {
    this.isWX = typeof wx !== 'undefined' && typeof wx.getSystemInfoSync === 'function';
    this.adUnitId = ''; // 上线前填入你的微信激励视频广告位 ID
    this.rewardedAd = null;
  }

  getSystemInfo() {
    if (this.isWX) {
      const info = wx.getSystemInfoSync();
      const safeArea = info.safeArea || { top: 24, bottom: info.windowHeight || 844 };
      return {
        windowWidth: info.windowWidth || 390,
        windowHeight: info.windowHeight || 844,
        pixelRatio: info.pixelRatio || 2,
        safeTop: safeArea.top || 24,
        safeBottom: Math.max(0, (info.windowHeight || 844) - (safeArea.bottom || (info.windowHeight || 844)))
      };
    }
    return { windowWidth: 390, windowHeight: 844, pixelRatio: 2, safeTop: 24, safeBottom: 20 };
  }

  getMenuButtonRect() {
    try {
      if (this.isWX && typeof wx.getMenuButtonBoundingClientRect === 'function') {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.height > 0) return rect;
      }
    } catch (_) {}
    const sys = this.getSystemInfo();
    return {
      top: Math.max(12, sys.safeTop),
      right: sys.windowWidth - 12,
      left: sys.windowWidth - 99,
      width: 87,
      height: 32,
      bottom: Math.max(12, sys.safeTop) + 32
    };
  }

  createCanvas() {
    return wx.createCanvas();
  }

  createImage(src) {
    const img = wx.createImage();
    img.src = src;
    return img;
  }

  createAudioContext() {
    try {
      if (this.isWX && typeof wx.createWebAudioContext === 'function') {
        return wx.createWebAudioContext();
      }
      if (typeof AudioContext !== 'undefined') return new AudioContext();
    } catch (_) {}
    return null;
  }

  getStorage(key, fallback) {
    try {
      const raw = wx.getStorageSync(key);
      if (raw === '' || raw === undefined || raw === null) return fallback;
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (_) {
      return fallback;
    }
  }

  setStorage(key, value) {
    try {
      wx.setStorageSync(key, JSON.stringify(value));
    } catch (_) {}
  }

  vibrate(type = 'light') {
    try {
      if (this.isWX && typeof wx.vibrateShort === 'function') {
        wx.vibrateShort({ type });
      }
    } catch (_) {}
  }

  shareAppMessage(opts) {
    try {
      if (this.isWX && typeof wx.shareAppMessage === 'function') {
        wx.shareAppMessage(opts || { title: '快来一起拉长猫猫，把整个房间铺满吧！' });
        return true;
      }
    } catch (_) {}
    return false;
  }

  showRewardedVideoAd(onReward) {
    if (this.isWX && this.adUnitId && typeof wx.createRewardedVideoAd === 'function') {
      if (!this.rewardedAd) {
        this.rewardedAd = wx.createRewardedVideoAd({ adUnitId: this.adUnitId });
      }
      const onClose = (res) => {
        if (this.rewardedAd.offClose) this.rewardedAd.offClose(onClose);
        onReward(!!(res && res.isEnded));
      };
      this.rewardedAd.onClose(onClose);
      this.rewardedAd.show().catch(() => {
        this.rewardedAd.load().then(() => this.rewardedAd.show()).catch(() => onReward(false));
      });
      return;
    }
    // 未配置正式广告位时，开发与试玩模式直接发放奖励
    onReward(true);
  }
}

module.exports = PlatformAdapter;
