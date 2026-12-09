// wx-shim.js: 浏览器端轻量微信小游戏 wx.* 模拟层 + CommonJS require 加载器
// 仅用于 Web 试玩，已在 project.config.json 中排除出微信小游戏主包
(function () {
  'use strict';

  const LOGICAL_W = 390;
  const LOGICAL_H = 844;
  const DPR = Math.min(window.devicePixelRatio || 2, 2);

  // ===== 1. 简易 CommonJS 模块加载器 =====
  const moduleCache = {};

  function normalizePath(baseDir, reqPath) {
    let joined = reqPath;
    if (reqPath.startsWith('./') || reqPath.startsWith('../')) {
      const parts = (baseDir ? baseDir.split('/') : []).concat(reqPath.split('/'));
      const stack = [];
      for (const p of parts) {
        if (!p || p === '.') continue;
        if (p === '..') stack.pop();
        else stack.push(p);
      }
      joined = stack.join('/');
    } else {
      joined = reqPath.replace(/^\/+/, '');
    }
    if (!joined.endsWith('.js') && !joined.endsWith('.json')) {
      joined += '.js';
    }
    return joined;
  }

  function dirname(filePath) {
    const idx = filePath.lastIndexOf('/');
    return idx === -1 ? '' : filePath.slice(0, idx);
  }

  function loadModule(resolvedPath) {
    if (moduleCache[resolvedPath]) return moduleCache[resolvedPath].exports;

    const xhr = new XMLHttpRequest();
    const cacheBust = window.location.search || '';
    xhr.open('GET', resolvedPath + cacheBust, false);
    xhr.send(null);
    if (xhr.status !== 200 && xhr.status !== 0) {
      throw new Error(`Failed to load module: ${resolvedPath} (HTTP ${xhr.status})`);
    }

    const mod = { exports: {} };
    moduleCache[resolvedPath] = mod;

    if (resolvedPath.endsWith('.json')) {
      mod.exports = JSON.parse(xhr.responseText);
      return mod.exports;
    }

    const dir = dirname(resolvedPath);
    const localRequire = function (reqPath) {
      return loadModule(normalizePath(dir, reqPath));
    };

    const fn = new Function('require', 'module', 'exports', xhr.responseText + `\n//# sourceURL=${resolvedPath}`);
    fn(localRequire, mod, mod.exports);
    return mod.exports;
  }

  window.runMiniGameEntry = function (entryPath) {
    return loadModule(normalizePath('', entryPath || './game.js'));
  };

  // ===== 2. 微信小游戏 wx.* 模拟层 =====
  const listeners = {
    touchStart: [],
    touchMove: [],
    touchEnd: [],
    touchCancel: []
  };

  let mainCanvas = null;
  let isMouseDown = false;

  function toLogicalCoords(clientX, clientY) {
    if (!mainCanvas) return { clientX, clientY };
    const rect = mainCanvas.getBoundingClientRect();
    const scaleX = LOGICAL_W / rect.width;
    const scaleY = LOGICAL_H / rect.height;
    return {
      clientX: (clientX - rect.left) * scaleX,
      clientY: (clientY - rect.top) * scaleY
    };
  }

  function emit(type, payload) {
    const list = listeners[type] || [];
    for (const cb of list) {
      try { cb(payload); } catch (err) { console.error(err); }
    }
  }

  function bindCanvasEvents(canvas) {
    // 鼠标拖拽映射
    canvas.addEventListener('mousedown', (e) => {
      isMouseDown = true;
      const pt = toLogicalCoords(e.clientX, e.clientY);
      emit('touchStart', { touches: [pt], changedTouches: [pt] });
    });
    window.addEventListener('mousemove', (e) => {
      if (!isMouseDown) return;
      const pt = toLogicalCoords(e.clientX, e.clientY);
      emit('touchMove', { touches: [pt], changedTouches: [pt] });
    });
    window.addEventListener('mouseup', () => {
      if (!isMouseDown) return;
      isMouseDown = false;
      emit('touchEnd', { touches: [], changedTouches: [] });
    });

    // 移动端触摸映射
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      const pt = toLogicalCoords(t.clientX, t.clientY);
      emit('touchStart', { touches: [pt], changedTouches: [pt] });
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      const pt = toLogicalCoords(t.clientX, t.clientY);
      emit('touchMove', { touches: [pt], changedTouches: [pt] });
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      emit('touchEnd', { touches: [], changedTouches: [] });
    }, { passive: false });

    canvas.addEventListener('touchcancel', () => {
      emit('touchCancel', { touches: [], changedTouches: [] });
    });
  }

  window.wx = {
    getSystemInfoSync() {
      return {
        windowWidth: LOGICAL_W,
        windowHeight: LOGICAL_H,
        pixelRatio: DPR,
        statusBarHeight: 44,
        safeArea: {
          top: 44,
          bottom: LOGICAL_H - 20,
          left: 0,
          right: LOGICAL_W,
          width: LOGICAL_W,
          height: LOGICAL_H - 64
        }
      };
    },

    getMenuButtonBoundingClientRect() {
      return {
        top: 48,
        bottom: 80,
        left: LOGICAL_W - 94,
        right: LOGICAL_W - 7,
        width: 87,
        height: 32
      };
    },

    createCanvas() {
      const existing = document.getElementById('game-canvas');
      const canvas = existing || document.createElement('canvas');
      if (!existing) {
        canvas.id = 'game-canvas';
        document.body.appendChild(canvas);
      }
      if (!mainCanvas) {
        mainCanvas = canvas;
        bindCanvasEvents(canvas);
      }
      return canvas;
    },

    createImage() {
      return new Image();
    },

    getStorageSync(key) {
      try {
        return localStorage.getItem(key) || '';
      } catch (_) {
        return '';
      }
    },

    setStorageSync(key, value) {
      try {
        localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      } catch (_) {}
    },

    vibrateShort() {
      try {
        if (navigator.vibrate) navigator.vibrate(12);
      } catch (_) {}
    },

    createWebAudioContext() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      return Ctx ? new Ctx() : null;
    },

    createRewardedVideoAd() {
      const closeHandlers = [];
      return {
        onClose(cb) { closeHandlers.push(cb); },
        offClose(cb) {
          const i = closeHandlers.indexOf(cb);
          if (i !== -1) closeHandlers.splice(i, 1);
        },
        load() { return Promise.resolve(); },
        show() {
          setTimeout(() => {
            closeHandlers.slice().forEach((cb) => cb({ isEnded: true }));
          }, 120);
          return Promise.resolve();
        }
      };
    },

    showShareMenu() {},

    shareAppMessage(opts) {
      console.info('[wx-shim] shareAppMessage:', opts);
    },

    onTouchStart(cb) { listeners.touchStart.push(cb); },
    onTouchMove(cb) { listeners.touchMove.push(cb); },
    onTouchEnd(cb) { listeners.touchEnd.push(cb); },
    onTouchCancel(cb) { listeners.touchCancel.push(cb); }
  };
})();
