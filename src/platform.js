// PlatformAdapter: 微信小游戏原生 wx.* API 适配层（v1.2 含插屏广告、场景埋点与战绩图分享）
class PlatformAdapter {
  constructor() {
    this.isWX = typeof wx !== 'undefined' && typeof wx.getSystemInfoSync === 'function';
    this.adUnitId = '';             // 上线前填入激励视频广告位 ID
    this.interstitialAdUnitId = ''; // 上线前填入插屏广告位 ID
    this.rewardedAd = null;
    this.interstitialAd = null;
    this.clearsSinceInterstitial = 0;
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

  // 微信场景分析 / 自定义事件上报钩子（无真机环境时静默跳过）
  reportEvent(eventName, params) {
    try {
      if (this.isWX && typeof wx.reportEvent === 'function') {
        wx.reportEvent(eventName, params || {});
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

  // 优先截取当前满屏猫猫战绩图再唤起微信分享
  shareCanvasSnapshot(canvas, opts) {
    const payload = opts || { title: '快来一起拉长猫猫，把整个房间铺满吧！' };
    try {
      if (this.isWX && canvas && typeof canvas.toTempFilePath === 'function' && typeof wx.shareAppMessage === 'function') {
        canvas.toTempFilePath({
          x: 0,
          y: 0,
          width: canvas.width,
          height: canvas.height,
          destWidth: 500,
          destHeight: 400,
          fileType: 'jpg',
          quality: 0.85,
          success: (res) => {
            wx.shareAppMessage({ title: payload.title, imageUrl: res.tempFilePath });
          },
          fail: () => {
            wx.shareAppMessage(payload);
          }
        });
        return true;
      }
    } catch (_) {}
    return this.shareAppMessage(payload);
  }

  showRewardedVideoAd(onReward) {
    this.reportEvent('reward_ad_trigger', { slot: 'hint_autofill' });
    if (this.isWX && this.adUnitId && typeof wx.createRewardedVideoAd === 'function') {
      if (!this.rewardedAd) {
        this.rewardedAd = wx.createRewardedVideoAd({ adUnitId: this.adUnitId });
      }
      const onClose = (res) => {
        if (this.rewardedAd.offClose) this.rewardedAd.offClose(onClose);
        const ended = !!(res && res.isEnded);
        this.reportEvent('reward_ad_close', { ended: ended ? 1 : 0 });
        onReward(ended);
      };
      this.rewardedAd.onClose(onClose);
      this.rewardedAd.show().catch(() => {
        this.rewardedAd.load().then(() => this.rewardedAd.show()).catch(() => onReward(false));
      });
      return;
    }
    onReward(true);
  }

  // 温和插屏节奏：前 3 关绝对零广告，之后每过 3 关触发一次（未配广告位时静默跳过）
  maybeShowInterstitial(levelId) {
    if (levelId <= 3) return;
    this.clearsSinceInterstitial += 1;
    if (this.clearsSinceInterstitial < 3) return;
    this.clearsSinceInterstitial = 0;

    if (this.isWX && this.interstitialAdUnitId && typeof wx.createInterstitialAd === 'function') {
      try {
        if (!this.interstitialAd) {
          this.interstitialAd = wx.createInterstitialAd({ adUnitId: this.interstitialAdUnitId });
        }
        this.interstitialAd.show().catch(() => {});
      } catch (_) {}
    }
  }
}

module.exports = PlatformAdapter;
