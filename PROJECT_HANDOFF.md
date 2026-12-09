# 《拉长猫猫》微信小游戏项目交接与架构规范 (v1.4)

## 1. 核心架构与目录
- `game.js`：唯一原生入口，负责 Canvas 初始化、帧循环与触摸分发。
- `src/platform.js`：微信 API 适配层（激励视频、插屏广告、转发分享、`reportEvent` 埋点、本地存档）。
- `src/audio.js`：纯 WebAudio 合成马林巴/卡林巴音效与八音盒 BGM（含冰面、开关、购买家具音效）。
- `src/core.js`：零 DOM 依赖纯逻辑核心层（滑溜冰面、猫爪开关门、猫隧道、睡猫、纸袋猫、小鱼干经济与 GM 调试接口）。
- `src/renderer.js`：纯 Canvas 2D 棋盘、16 品种猫咪、3D 质感房间与粒子动效。
- `src/home_decor.js`：12 件纯 Canvas 2D 矢量互动家具（含互动锚点、状态气泡与微动效）。
- `src/home_cats.js`：「我的猫窝」全身可活动小猫养成引擎（自主巡游、与家具物理互动、点地板唤猫、抚摸冒爱心）。
- `src/quotes.js`：16 品种猫咪专属热梗语录与 120 关里程碑解锁表。
- `src/ui.js`：放大版「我的猫窝」首屏、GM 工程调试面板（`SHOW_GM_ENTRY = true`，提审前改为 `false` 即可关闭）、2 页装扮商店、2 页猫咪图鉴、每日月历与结算弹窗。
- `src/levels.js`：120 关全量数学可解关卡库（4 大章节：客厅木地板 1–30、阳光榻榻米 31–60、厨房小瓷砖 61–90、阳台小草地 91–120）。
- `assets/sprites/`：39 张透明底手绘水彩 PNG（原有 33 张 + v1.4 新增 6 个品种 `cat_maine.png` / `cat_munchkin.png` / `cat_devon.png` / `cat_russian.png` / `cat_garfield.png` / `cat_lihua.png`，主包总计约 1.6MB，远低于 4MB 限制）。
- `index.html` & `wx-shim.js`：仅用于 H5/GitHub Pages 预览，已通过 `project.config.json` 的 `packOptions.ignore` 排除在微信提审包之外。

## 2. 微信小游戏硬性红线（零容忍）
1. `game.js` 与 `src/*.js` 严禁出现 `document`、`window`、`HTMLElement`。
2. 严禁调用原生 `ctx.roundRect()`，统一使用 `roundRectPath(ctx, x, y, w, h, r)`。
3. 严禁在 Canvas 文本中绘制系统 Emoji。
4. 所有资源路径严禁以 `/` 开头，必须使用 `assets/sprites/...`。
5. 发布微信小游戏提审前，将 `src/ui.js` 顶部的 `SHOW_GM_ENTRY` 改为 `false` 即可一键隐藏顶栏「GM」按钮。
