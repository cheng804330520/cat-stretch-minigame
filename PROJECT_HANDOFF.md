# 拉长猫猫 · 微信小游戏项目交接与协作规范 (PROJECT_HANDOFF.md)

## 1. 工程架构 (v1.2)
- `game.js`：微信小游戏原生入口、双场景主循环（`home` 极简首屏 / `play` 游玩）与触控分发
- `src/platform.js`：微信 `wx.*` 桥接层（安全区胶囊、存储、震动、激励视频、温和插屏节奏、场景埋点 `reportEvent`、`canvas.toTempFilePath` 战绩图分享、WebAudio）
- `src/audio.js`：纯 WebAudio 治愈系木琴/马林巴合成音效与轻柔八音盒 BGM（零外部音频包体）
- `src/quotes.js`：10 品种猫咪专属热梗语录（40 条）+ 共享热梗池（8 条）+ 里程碑解锁表
- `src/core.js`：零 DOM 依赖纯逻辑核心（4 章玩法、斜拉吸附容错、睡猫唤醒、猫隧道 `portalHoldCell` 防回弹、孤岛死局检测、二级提示、每日月历打卡记录与里程碑进度）
- `src/renderer.js`：纯 Canvas 2D 渲染器（4 套房间立体材质、猫咪接触阴影与高光、Q 弹动画、通关波浪粒子演出、第 1 关手势引导与机制轻气泡）
- `src/ui.js`：纯 Canvas 2D 矢量 UI（极简首屏互动猫、顶部胶囊安全区适配、静音键、主页键、防跳关锁定、7 连点标题开发者模式、120 关选关、10 品种图鉴、每日挑战月历打卡弹窗、结算页点击猫咪热梗轮播）
- `src/levels.js`：120 关主线题库（含第 9 关异形猫爪、第 10 关睡猫与猫隧道）
- `assets/sprites/`：33 张通用透明 PNG 精灵图
- `index.html` & `wx-shim.js`：纯外挂式 GitHub Pages 浏览器试玩壳（已通过 `project.config.json` 的 `packOptions.ignore` 排除出微信主包）

## 2. 微信小游戏硬红线（零容忍）
1. `game.js` 与 `src/*.js` 严格零 `document` / `window` / `HTMLElement` 引用。
2. 禁止使用原生 `ctx.roundRect()`，统一调用 `roundRectPath(ctx, x, y, w, h, r)`。
3. 禁止在 Canvas 内绘制任何系统 Emoji，全部使用 Canvas 2D 矢量路径或 PNG 素材。
4. 所有资源路径禁止前导 `/`，统一使用 `assets/sprites/xxx.png`。
5. 微信主包严格 `< 4MB`（`tools/`、`index.html`、`wx-shim.js`、`README.md`、`PROJECT_HANDOFF.md` 均排除出主包）。

## 3. 强制交付规则（每次修改必须执行）
> 每次完成代码修改或应用 drop-in 补丁包后，必须先执行静态红线检查与无头逻辑验证，然后自动执行 `git add` → `git commit` → `git push` 同步到 GitHub，并在回复末尾固定给出带最新 7 位 commit 短哈希防缓存参数的线上试玩链接：`https://cheng804330520.github.io/cat-stretch-minigame/?v=<short_sha>`，同时附上本次 commit 哈希、主包体积与验收结果。
