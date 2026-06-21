# 文字动效目录（anim / idle / color）

主角是文字。动效分两层：**PREMIUM 高级层**（苹果 keynote / apple.com / SpaceX 科技 HUD 风格的"纯文字 PPT 动画"，平稳、克制、落定即定）和 **CUTE 笨笨层**（原来的逐字弹跳，活泼拟人）。全部为**帧函数**（按当前帧算，渲染确定可复现）。实现：`remotion/src/KineticText.tsx`。

`make-storyboard` **默认走 premium**（高级层）：按内容给每段挑动效，标题/金句/数据用强动效，其余走平稳款；premium 段 `idle` 一律 `none`（高级 = 落定后纹丝不动）。想要活泼弹跳整片，加 `--cute`。

每段可设：`anim`（入场）、`idle`（待机，premium 建议 none）、`color`（配色，premium 自动单色）、可选 `kicker`（眉标小字）、可选 `sheen`（落定后一道高光扫过）。

---

## PREMIUM 高级层（12 种，keynote 级）

> 共同特征：单色（fg + 一个 accent）、紧字距、紧行距、平衡换行、克制阴影、**强调只换色不蹦**、落定后绝对静止。专为"高级纯文字 PPT"打造。

### block（整句作为一个单位动）
| 值 | 效果 | 出处 |
|----|------|------|
| `riseSettle` | **旗舰默认**：整句上移 28px + 1.05→1.0 缩放 + 4px 模糊化清，一根弹簧带动，落定即锐利 | apple.com hero |
| `focusIn` | 镜头对焦：从 8px 模糊+略宽字距"咔"地合到锐利（最强，少用） | 苹果 |
| `maskRise` | 自下而上硬边揭幕（clip-path），无模糊、最干净 | keynote 行揭示 |
| `maskWipeLR` | 从左到右擦写（编辑/清单感） | 科技 deck |
| `trackIn` | 字距由疏收紧 + 淡入（≤10 字短句最佳） | apple 大标题 |
| `monolabel` | 宽字距收拢的"规格标签"，内嵌英文/数字转等宽大写 | SpaceX 仪表标签 |
| `clauseBuild` | 按标点把句子拆 2–3 个分句，依次升起、先到先停（时间做层级） | keynote build |
| `quoteFrame` | 金句款：超大低透明 「」 引号在后面浮现，宋体正文 + 强调线 | 编辑式拉引 |
| `rgbSplit` | 一次性 RGB 错位故障抖动 ~0.4s 后合成锐利（金句/爆点，全片 1–2 次） | CRT/信号锁定 |

### char（逐字动，但克制）
| 值 | 效果 |
|----|------|
| `charFocus` | 逐字由虚到实、轻微上移聚焦（无果冻挤压、无待机）；≤14 字 |
| `decode` | **HUD 招牌**：每字先乱码（片假名/笔画/数字/符号）再"咔"锁定真字，左→右解码，accent2→fg 变色 |
| `terminal` | 终端逐字打印 + 闪烁方块光标（无淡入，机械节奏）；数据/科技段 |

**kicker（眉标）**：可给 premium 段加 `kicker:"小标题"`，会在正文上方出现宽字距小字 + 一道收拢的 accent 线（keynote「这是个正经标题」的信号）。⚠ kicker 文字是**额外文字**，封面只放标题不加 kicker。
**sheen（高光）**：`sheen:true` 时，block 入场落定后约 0.7s 一道镜面高光扫过一次（apple 玻璃质感）。

---

## CUTE 笨笨层（24 种，活泼，`--cute` 或手动指定）

| 值 | 效果 | 值 | 效果 |
|----|------|----|------|
| `bounce` | 从下弹起+缩放 | `roll` | 从左滚入(旋转360°) |
| `hop` | 跳起+轻转 | `spin` | 原地旋转540°入场 |
| `pop` | 从0放大弹出 | `shake` | 抖着出现(发抖) |
| `drop` | 从上掉落+落地挤压 | `scroll` | 从下快速滚动入(卷轴) |
| `wobble` | 缩放+左右摇摆 | `flip` | 3D翻转(rotateY)入场 |
| `wave` | 逐字波浪升起 | `elastic` | 强弹性过冲(Q弹) |
| `zoom` | 从特大缩到正常 | `scatter` | 四面八方飞入并聚拢 |
| `swing` | 顶部为轴荡入 | `typewriter` | 逐字打字机式出现 |

**旋转/跳跃家族（8 种，新增，参考 Animate.css 翻转/旋转/特技 + GSAP SplitText）**

| 值 | 效果 | 值 | 效果 |
|----|------|----|------|
| `tumble` | 翻滚跳跃：整圈翻转+抛物线弹跳 | `helix` | 螺旋下降：rotateY 1.5 圈+下落 |
| `cartwheel` | 侧手翻：从右滚入、旋转 720° | `jackbox` | 弹出盒子：缩放回弹+回旋解扣 |
| `flipX` | 三维翻面：rotateX 上下翻(flipInX) | `boing` | 弹跳上场：竖直弹起+轻旋 |
| `coin` | 硬币立旋：rotateY 2.5 圈 | `vortex` | 漩涡聚拢：螺旋路径旋入 |

CUTE 自带：逐字错峰、落地果冻挤压、入场后待机晃动、强调词放大点亮蹦。

## idle：待机动效（9 种，CUTE 用；premium 用 none）
`jiggle`(默认轻晃) ｜ `shake` ｜ `wave` ｜ `pulse`(呼吸) ｜ `sway` ｜ `float` ｜ `tada`(注意力呼吸弹) ｜ `jello`(果冻歪斜) ｜ `none`(静止)。

## color：配色模式（5 种，CUTE 用；premium 强制单色 fg+accent）
- `accentbeat`（默认）：普通字 fg，强调词 accent。
- `gradient` / `cycle` / `duotone` / `rainbow`：多色，仅适合 CUTE 活泼内容。
- premium 段会自动忽略多色模式（高级 = 单色克制），强调词只换 accent 色、不蹦不放大。

## emphasis：关键词强调
`emphasis` 里的词（必须是该段原文里的字）：CUTE 层会放大 1.16×+accent+周期蹦；PREMIUM 层只换成 accent 色、同字号、不动（克制更高级）。每段挑 1–2 个。

## 字号 / 节奏（排版）
字号按字数自动定为层级：display 150(≤8字) / title 126(≤14) / title-sm 104(≤22) / body 84(≤34) / 70 / 60。premium 用紧字距（大字 -0.01em）、紧行距(1.14–1.18)、`maxWidth 72%`、`padding 0 14%`、平衡换行，单段≤2 行最佳。CUTE 用松行距(1.32)、`maxWidth 84%`。`make-storyboard` 已按标点/停顿切成短句。

## 搭配建议（从文字动画设计角度）
- **premium 默认**：叙述句 riseSettle / maskRise；强调/金句 focusIn / quoteFrame；短句 trackIn / charFocus；数据 decode / maskWipeLR；多分句 clauseBuild。强动效(focusIn)≤1/5 段，accent 动效(decode/rgbSplit/sheen)全片≤2–3 次，留给标题/爆点/数据。
- 相邻段尽量换不同 anim，画面才有变化但整体保持高级克制。
- 想要"笨笨哒哒"活泼整片或某段：`--cute` 或把该段 anim 设成 CUTE 值（idle 给 jiggle/float、color 给 cycle/rainbow）。
