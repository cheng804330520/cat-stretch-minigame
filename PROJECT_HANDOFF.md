# 拉长猫猫 · 微信小游戏项目交接与协作规范 (PROJECT_HANDOFF.md)

## 1. 工程架构 (v1.3)
- `game.js`：微信小游戏原生入口、双场景主循环（`home` 我的猫窝 / `play` 游玩）与触控分发
- `src/platform.js`：微信 `wx.*` 桥接层（安全区胶囊、存储、震动、激励视频、温和插屏节奏、场景埋点 `reportEvent`、`canvas.toTempFilePath` 战绩图分享、WebAudio）
- `src/audio.js`：纯 WebAudio 治愈系木琴/马林巴合成音效（含滑冰、开关门、家具购买音效）与轻柔八音盒 BGM
- `src/home_decor.js`：「我的猫窝」6 件纯矢量家具数据、房间绘制器与商店缩略图
- `src/quotes.js`：10 品种猫咪专属热梗语录（40 条）+ 共享热梗池（8 条）+ 里程碑解锁表
- `src/core.js`：零 DOM 依赖纯逻辑核心（前 10 关快节奏全机制、滑溜冰面自动滑行、猫爪开关与围栏门、睡猫唤醒、猫隧道 `portalHoldCell` 防回弹、小鱼干经济与猫窝装扮存档、修复里程碑只指向未解锁新猫）
- `src/renderer.js`：纯 Canvas 2D 渲染器（4 套房间立体材质、晶莹滑冰格、红猫爪开关与木栅栏门、猫咪接触阴影与高光、Q 弹与通关波浪演出）
- `src/ui.js`：纯 Canvas 2D 矢量 UI（「我的猫窝」多猫同屏互动首屏、装扮商店弹窗、每日月历打卡弹窗、120 关选关、10 品种图鉴、小鱼干奖励结算弹窗）
- `src/levels.js`：120 关主线题库（Lv.1–10 快节奏全机制：基础 → 拐弯 → 毛线球 → 小鱼干方向 → 异形猫爪 → 直线暹罗 → 滑溜冰面 → 猫爪开关门 → 纸袋神秘猫 → 睡猫与猫隧道）
- `assets/sprites/`：33 张通用透明 PNG 精灵图
- `index.html` & `wx-shim.js`：纯外挂式 GitHub Pages 浏览器试玩壳（已排除出微信主包）

## 2. 微信小游戏硬红线（零容忍）
1. `game.js` 与 `src/*.js` 严格零 `document` / `window` / `HTMLElement` 引用。
2. 禁止使用原生 `ctx.roundRect()`，统一调用 `roundRectPath(ctx, x, y, w, h, r)`。
3. 禁止在 Canvas 内绘制任何系统 Emoji，全部使用 Canvas 2D 矢量路径或 PNG 素材。
4. 所有资源路径禁止前导 `/`，统一使用 `assets/sprites/xxx.png`。
5. 微信主包严格 `< 4MB`（`tools/`、`index.html`、`wx-shim.js`、`README.md`、`PROJECT_HANDOFF.md` 均排除出主包）。

## 3. 强制交付规则（每次修改必须执行）
> 每次完成代码修改或应用 drop-in 补丁包后，必须先执行静态红线检查与无头逻辑验证，然后自动执行 `git add` → `git commit` → `git push` 同步到 GitHub，并在回复末尾固定给出带最新 7 位 commit 短哈希防缓存参数的线上试玩链接：`https://cheng804330520.github.io/cat-stretch-minigame/?v=<short_sha>`，同时附上本次 commit 哈希、主包体积与验收结果。
