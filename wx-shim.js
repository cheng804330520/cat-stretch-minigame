// wx-shim.js: 浏览器试玩模拟层（仅用于 GitHub Pages 试玩，已通过 packOptions.ignore 排除出微信主包）
(function () {
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('game-canvas');
  const touchListeners = { start: [], move: [], end: [] };

  function getRect() {
    const r = stage.getBoundingClientRect();
    return { width: Math.round(r.width) || 390, height: Math.round(r.height) || 844 };
  }

  function mapPoint(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { clientX: clientX - r.left, clientY: clientY - r.top };
  }

  let mouseDown = false;
  canvas.addEventListener('mousedown', (e) => {
    mouseDown = true;
    const pt = mapPoint(e.clientX, e.clientY);
    touchListeners.start.forEach(fn => fn({ touches: [pt] }));
  });
  window.addEventListener('mousemove', (e) => {
    if (!mouseDown) return;
    const pt = mapPoint(e.clientX, e.clientY);
    touchListeners.move.forEach(fn => fn({ touches: [pt] }));
  });
  window.addEventListener('mouseup', () => {
    if (!mouseDown) return;
    mouseDown = false;
    touchListeners.end.forEach(fn => fn({ touches: [] }));
  });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    if (!t) return;
    const pt = mapPoint(t.clientX, t.clientY);
    touchListeners.start.forEach(fn => fn({ touches: [pt] }));
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    if (!t) return;
    const pt = mapPoint(t.clientX, t.clientY);
    touchListeners.move.forEach(fn => fn({ touches: [pt] }));
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    touchListeners.end.forEach(fn => fn({ touches: [] }));
  }, { passive: false });

  window.wx = {
    getSystemInfoSync() {
      const { width, height } = getRect();
      return {
        windowWidth: width,
        windowHeight: height,
        pixelRatio: Math.min(window.devicePixelRatio || 2, 2),
        safeArea: { top: 12, bottom: height, left: 0, right: width, width, height }
      };
    },
    getMenuButtonBoundingClientRect() {
      const { width } = getRect();
      return { top: 12, bottom: 44, left: width - 99, right: width - 12, width: 87, height: 32 };
    },
    createCanvas() { return canvas; },
    createImage() { return new Image(); },
    createWebAudioContext() {
      const AC = window.AudioContext || window.webkitAudioContext;
      return AC ? new AC() : null;
    },
    getStorageSync(key) {
      try { return localStorage.getItem(key) || ''; } catch (_) { return ''; }
    },
    setStorageSync(key, val) {
      try { localStorage.setItem(key, String(val)); } catch (_) {}
    },
    vibrateShort() {
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {}
    },
    shareAppMessage() { return false; },
    onTouchStart(fn) { touchListeners.start.push(fn); },
    onTouchMove(fn) { touchListeners.move.push(fn); },
    onTouchEnd(fn) { touchListeners.end.push(fn); }
  };

  // 轻量同步 CommonJS 模块加载器，直接运行原生微信小游戏 game.js 与 src/*.js
  const moduleCache = {};
  const qs = window.location.search || '';

  function resolvePath(baseDir, req) {
    let p = req;
    if (p.startsWith('./')) p = baseDir + p.slice(2);
    else if (p.startsWith('../')) p = p.replace('../', '');
    if (!p.endsWith('.js')) p += '.js';
    return p;
  }

  function loadModule(path) {
    if (moduleCache[path]) return moduleCache[path].exports;
    const xhr = new XMLHttpRequest();
    xhr.open('GET', path + qs, false);
    xhr.send(null);
    if (xhr.status < 200 || xhr.status >= 300) {
      throw new Error('Failed to load module: ' + path + ' (' + xhr.status + ')');
    }
    const mod = { exports: {} };
    moduleCache[path] = mod;
    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
    const localRequire = (req) => loadModule(resolvePath(dir, req));
    const fn = new Function('require', 'module', 'exports', xhr.responseText + '\n//# sourceURL=' + path);
    fn(localRequire, mod, mod.exports);
    return mod.exports;
  }

  loadModule('game.js');
})();
