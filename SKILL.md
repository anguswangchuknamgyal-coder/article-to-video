---
name: article-to-video
description: 把用户写好的文章做成"文字动画视频"——逐字照读原文(不改写)，用用户克隆的平和音色配音，屏幕主角是会动的文字：文字逐字蹦跳入场、笨笨哒哒、拟人化地动来动去，关键词放大点亮。并按文章标题生成 9:16 抖音竖版封面(图上只放标题)。每生成一个产物(配音/封面/画面)都停下让用户人工核验，确认后才进入下一步。当用户发来一篇文章并希望做成朗读视频、文字动画、kinetic typography、配音视频或配套竖版封面时使用。基于 Remotion(文字动效) + MiniMax 海螺(个人声音克隆 TTS) + ffprobe(音画同步)。独立技能，不依赖任何其它 skill。
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash(node *)
  - Bash(ffmpeg *)
  - Bash(ffprobe *)
  - Bash(npm *)
  - Bash(ls *)
  - Bash(mkdir *)
  - Bash(open *)
---

# article-to-video：文章 → 文字动画视频 + 克隆配音 + 9:16 封面

把一篇文章做成**文字动画视频**：**逐字照读你的原文**，用**你克隆的平和音色**配音；屏幕上的**主角是文字本身**——默认走**高级"纯文字 PPT / keynote"风格**（苹果 / SpaceX 那种聚焦、揭幕、字距收拢、解码、镜面高光），落定即锐利、克制高级；也可切成活泼的"笨笨哒哒"弹跳层。再出一张 **9:16 抖音竖版封面**（图上只放标题）。

**铁律（本技能的灵魂，务必遵守）**
1. **逐字照读，不改写**：旁白 = 你文章的原文，按标点/语气停顿切成短句 beats，绝不改动任何一个字。
2. **文字当主角，动效高级且丰富**：画面就是会动的大字（kinetic typography）。**默认 PREMIUM 高级层**（12 种 keynote/HUD 动效：riseSettle/focusIn/maskRise/maskWipeLR/trackIn/monolabel/clauseBuild/quoteFrame/rgbSplit/charFocus/decode/terminal + 眉标 kicker + 镜面 sheen + 紧字距/紧行距/单色克制的高级排版）；另有 **CUTE 活泼层**（24 种弹跳，含**单字旋转/跳跃家族** tumble/cartwheel/flipX/coin/helix/jackbox/boing/vortex，`--cute` 或手动指定，笨笨哒哒）。不用 AI 场景插画。见 `references/animation-catalog.md`。
3. **配音平和**：neutral 情绪 / speed 0.92 / pitch 0，语气平稳不忽高忽低。
4. **每步人工核验**：背景→你看；配音→你听；封面→你看；画面→你看；**你说 OK 才进下一步**。
5. **每篇专属背景，且必为动图**：你作为视觉设计专家，给每篇文章定制一套不同的背景（`meta.background`），用户审核通过才用。背景**永远在动**（渐变光源漂移+呼吸、装饰形状游移/旋转/呼吸、氛围粒子流动），绝不是静态图。
6. **封面**：纯文字设计封面，**两版自动出**——抖音竖版 9:16(`cover-douyin.png`) + YouTube 横版 16:9(`cover-youtube.png`)，同一套设计自适应画幅，**右下角带制作当日年月日**。

> 自包含：自己的 `remotion/` 工程、`scripts/`、`config/`。配音直接调 MiniMax；**不调用任何其它 skill**。文字动效全部由代码逐帧生成、确定可复现。

## 0. 前置检查
- 环境变量 `MINIMAX_API_KEY`、`MINIMAX_GROUP_ID`（配音必需，需联网）。
- `node`(18+)、`ffmpeg`/`ffprobe` 可用；`remotion/node_modules` 已装（缺则 `cd remotion && npm install`）。
- 声音样本：`录音素材/IMG_0456.mp3`（或自备，路径作参数传给 voice-setup）。

## 1. 克隆音色（仅首次，缓存到 config/voice.json）
若 `config/voice.json` 不存在或 voiceId 是占位符：
```bash
node scripts/voice-setup.mjs        # 默认用 录音素材/IMG_0456.mp3，已内置平和参数
```
→ 生成 `work/voice_test.mp3`。**【人工核验·音色】** 让用户试听确认像不像、够不够平和，OK 才继续。

## 2. 文章 → 逐句分镜（verbatim）+ 你作为视觉设计专家定制背景
```bash
node scripts/make-storyboard.mjs <文章.md> work/<slug>
```
- 自动取标题、把正文**按标点/语气停顿切成短句 beats（原文一个字不动）**、写 `work/<slug>/storyboard.json`，并**默认按内容给每段挑好 premium 高级动效**（标题/金句/数据用强动效，其余平稳款，premium 段 `idle:none`）。整片想活泼弹跳：加 `--cute`。
- 然后**你（Claude）微调这些、绝不动 text**：
  - **作为视觉设计专家，给本篇定制一套专属 `meta.background`**（每篇都要不一样）：配色 `colors`、`accent`/`accent2`、`fg`、`font`、氛围 `ambient`、装饰 `shapes`、`drift`、`type`/`angle`。见 `references/themes.md`。
  - 微调每段 `anim`（premium 12 种 / cute 16 种）+ `idle`（premium 用 none）；premium 段自动单色克制（多色 `color` 仅 cute 生效）。可给标题/章节段加 `kicker`（眉标）、给标题/金句的 block 段加 `sheen`（高光）。强动效 focusIn ≤1/5 段、accent 动效(decode/rgbSplit/sheen) 全片 ≤2–3 次。见 `references/animation-catalog.md`。
  - 给关键句加 `emphasis`（premium 只换色、cute 放大蹦）、给 `cover.accentWords` 设标题里要点亮的词。
- 校验 + 给用户看分镜（标题、段数、各段原文+动效、封面文案）：
```bash
node scripts/checks.mjs storyboard work/<slug>/storyboard.json
```
**【人工核验·文本】** 让用户确认断句与分镜无误（合规扫描只提示、不改原文，由用户定夺）。

## 3. 出片（强制逐段核验，pipeline 会自动停在每个核验点）
```bash
node scripts/pipeline.mjs work/<slug>                                   # 出背景样片后停
#   → 看 work/<slug>/bg-sample.mp4（专属背景风格），不满意就重设计 meta.background；OK 后：
node scripts/pipeline.mjs work/<slug> --bg-ok                           # 出配音后停
#   → 听 work/<slug>/audio/*，OK 后：
node scripts/pipeline.mjs work/<slug> --bg-ok --voice-ok               # 出封面后停
#   → 看 work/<slug>/cover-douyin.png（9:16，标题 + 右下角制作日期），OK 后：
node scripts/pipeline.mjs work/<slug> --bg-ok --voice-ok --cover-ok    # 出画面预览后停
#   → 看 work/<slug>/video-preview.mp4（前段），OK 后：
node scripts/pipeline.mjs work/<slug> --bg-ok --voice-ok --cover-ok --preview-ok   # 出整片
```
四个核验点：**背景 → 配音 → 封面 → 画面**。每到核验点，**你要把对应产物用 `open` 打开给用户看/听，等用户明确说 OK，再加下一个 `--*-ok` 继续**。不要替用户跳过核验。背景不满意就重新设计 `meta.background` 再跑（"视觉设计专家设计 + 用户审核"）。
（想免费预演不花配音钱：`--fake` 用占位音轨。）

## 4. 交付
- 视频：`work/<slug>/video.mp4`（默认 16:9 横屏，文字动画 + 你的平和配音）
- 封面：`work/<slug>/cover-douyin.png`（1080×1920 竖版，标题 + 右下角制作日期）

## 细节参考
- 分镜字段与示例 → `references/storyboard-schema.md`
- 文字动效(anim) + 画风(theme) → `references/animation-catalog.md`、`references/themes.md`
- 流程与核验点、排错 → `references/workflow-and-gates.md`
- 配音/MiniMax 细节 → `references/minimax-api.md`
