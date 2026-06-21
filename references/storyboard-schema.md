# storyboard.json schema（逐句分镜）

放在 `work/<slug>/storyboard.json`。通常由 `make-storyboard.mjs` 从文章自动生成（逐句切分、原文不动），Claude 只微调非 text 字段。

## 顶层结构
```jsonc
{
  "meta": {
    "title": "标题（取自文章首个 # 标题，也用于封面）",
    "subtitle": "副标题（可选）",
    "theme": "warm",          // 兜底预置画风；优先用下面的 background
    "background": { /* 每篇专属背景设计，见 themes.md。强烈建议每篇都定制 */ },
    "colorMode": "accentbeat",// 全片默认文字配色模式（见 animation-catalog.md，可被每段 color 覆盖）
    "idle": "jiggle",         // (可选) 全片默认待机动效
    "fps": 30,
    "width": 1920,            // 视频画幅（默认 16:9 横屏；封面固定 9:16）
    "height": 1080,
    "lang": "zh"
  },
  "cover": {
    "title": "封面标题（默认=meta.title；图上只放它）",
    "subtitle": "（不显示在封面上，仅备注）",
    "accentWords": ["标题里要点亮的词"]   // 可空。封面右下角的制作日期由 build 自动加，无需填
  },
  "segments": [ /* 见下 */ ]
}
```

## segment（每段 = 一句照读的原文）
```jsonc
{
  "id": "s01",                 // 唯一，顺序即播放顺序
  "text": "我得先说一声谢谢。",  // 原文(按标点/停顿切的短句)，逐字照读，⚠绝不改动
  "emphasis": ["谢谢"],         // 屏幕上点亮的词(premium 只换色；cute 还会放大+蹦)，可空
  "anim": "riseSettle",        // 入场动效；默认 premium 高级层，见 animation-catalog.md
  "idle": "none",              // (可选) 待机动效；premium 建议 none(落定即静)；不填用 meta.idle
  "color": "accentbeat",       // (可选) 配色模式；premium 自动单色，多色模式仅 cute 生效
  "kicker": "开篇",            // (可选) 眉标小字(显示在正文上方+一道强调线)；⚠ 是额外文字
  "sheen": true,               // (可选) premium block 段落定后一道镜面高光扫过一次
  "pauseAfterMs": 320          // 本段读完的停顿(毫秒)；句末~320，分句~150
}
```
> `make-storyboard` 默认按内容自动挑 premium 动效并把 `idle` 设为 `none`。`anim` 取值见 animation-catalog.md：premium 12 种（riseSettle/focusIn/maskRise/maskWipeLR/trackIn/monolabel/clauseBuild/quoteFrame/rgbSplit/charFocus/decode/terminal）+ cute 16 种。`kicker`/`sheen` 由 Claude 按需添加（不是必填）。

## 铁律
- **text 是原文，逐字照读，绝不改写**（需求①）。`make-storyboard.mjs` 只断句、不改字；你也只调 anim/emphasis/theme，不动 text。
- **没有时长字段**：时长由配音实测推导（ceil(秒×fps)），保证音画同步。
- **没有插画/scenePrompt**：主角是文字，没有 AI 场景图（需求②）。
- **断句**：`make-storyboard` 先按 。！？…切句，过长的再按 ，、；：切，单段建议 ≤ 46 字（屏幕字才够大）。
- **合规**：合规扫描只**提示**风险词（绝对化/导流），**不改原文**——是否调整由你和用户定夺。

## Claude 微调建议（不动 text 的前提下）
- `meta.theme` / `meta.background`：按文章情绪设计专属背景（见 themes.md）。
- 每段 `anim`（默认 premium 高级层，见 animation-catalog.md）：叙述句 `riseSettle`/`maskRise`；强调/金句 `focusIn`/`quoteFrame`；短句 `trackIn`/`charFocus`；数据/科技 `decode`/`maskWipeLR`；多分句 `clauseBuild`。强动效(focusIn)≤1/5 段；accent 动效(decode/rgbSplit/sheen)全片≤2–3 次，留给标题/爆点/数据。相邻段尽量换着用。
- 想要某段或整片活泼"笨笨哒哒"：用 cute 动效（bounce/hop/pop/wobble…）并配 idle(jiggle/float)、color(cycle/rainbow)；整片活泼用 `make-storyboard … --cute`。
- `kicker`：给标题段/章节开头加眉标小字（会显示在画面上，属额外文字，慎用）。`sheen`：给标题/金句的 premium block 段加一道高光。
- `emphasis`：每段挑 1–2 个关键词点亮（premium 只换色、cute 放大蹦）。词必须是 text 里的原字。
- `cover.accentWords`：标题里最想突出的词（封面里换 accent 色）。
