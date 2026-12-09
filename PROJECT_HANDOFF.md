# 拉长猫猫（Cat Stretch）· 项目协作与交付规范

## 一、项目架构
本项目为**原生微信小游戏（纯 Canvas 2D、零 DOM 依赖）**，并通过外挂式 Web 试玩壳实现 GitHub Pages 线上直接试玩：

- `game.js`：微信小游戏主入口、主循环（`requestAnimationFrame`）、触控分发与场景切换。
- `src/platform.js`：微信 `wx.*` 桥接层（胶囊安全区、本地存储、震动、激励视频广告、转发）。
- `src/core.js`：纯逻辑核心（4 章 120 关玩法、孤岛死局检测、二级提示、睡猫、猫隧道 `portalHoldCell` 防回弹、每日挑战、图鉴解锁）。
- `src/renderer.js`：纯 Canvas 2D 棋盘与猫咪渲染器（10 品种花纹、4 套房间主题、纸袋/毛线球/小鱼干/隧道/睡猫）。
- `src/ui.js`：纯 Canvas 2D UI 与热区管理（顶部安全区 HUD、底部矢量图标栏、120 关选关、10 品种图鉴、每日挑战、过关结算弹窗、Toast）。
- `src/levels.js`：4 章 120 关题库（含第 9 关异形猫爪、第 10 关睡猫与猫隧道）。
- `assets/sprites/`：33 张透明 PNG 精灵图（10 品种 × `idle/stretch/happy` + `prop_yarn/prop_fish/prop_bag`）。
- `index.html` + `wx-shim.js`：**纯外挂式浏览器试玩壳**（已在 `project.config.json` 中排除出微信主包）。

## 二、微信小游戏硬红线（严禁违反）
1. **零 DOM 依赖**：`game.js` 与 `src/*.js` 中严禁出现 `document`、`window`、`HTMLElement`。
2. **禁止原生 `ctx.roundRect()`**：统一使用 `src/renderer.js` 导出的手写 `roundRectPath(ctx, x, y, w, h, r)`（基于 `arcTo`）。
3. **禁止 Canvas 内绘制系统 Emoji**：所有图标统一使用 Canvas 2D 矢量路径或 PNG 素材。
4. **资源相对路径**：统一使用 `assets/sprites/xxx.png`，禁止前导 `/`。
5. **主包体积 < 4MB**：`project.config.json` 的 `packOptions.ignore` 必须排除 `tools/`、`index.html`、`wx-shim.js`、`PROJECT_HANDOFF.md`、`README.md`。

## 三、强制交付规则（每次修改必执行）
> **每次完成代码修改后，必须自动执行 `git add` → `git commit` → `git push` 同步到 GitHub，并在回复末尾固定给出带最新 7 位 commit 短哈希防缓存参数的线上试玩链接：`https://cheng804330520.github.io/cat-stretch-minigame/?v=<short_sha>`，同时附上本次 commit 哈希与核心改动摘要。**
