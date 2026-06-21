# 流程、人工核验点与排错

## 全流程
```
克隆音色(仅首次) ──🔎核验音色──┐
文章 → make-storyboard(逐句,原文不动) → Claude微调theme/anim/emphasis → checks ──🔎核验文本──┐
pipeline: tts(配音) ──🔎核验配音── build → cover(9:16封面) ──🔎核验封面── preview(画面前段) ──🔎核验画面── final(整片)
```

## 人工核验点（需求④：每个产物都要你看过/听过才继续）
| 核验点 | 看/听什么 | 怎么过 |
|--------|-----------|--------|
| 音色 | `work/voice_test.mp3` | 像不像、够不够平和 → 满意才进下一步 |
| 文本 | storyboard 段落（标题、各段原文、动效、封面词） | 断句对不对、原文没改 → 确认 |
| **背景** | `work/<slug>/bg-sample.mp4` | `pipeline` 先出背景样片自动停 → 看专属背景 → 加 `--bg-ok`（不满意就重设计 meta.background 再跑） |
| 配音 | `work/<slug>/audio/*.mp3` | 加 `--bg-ok` 后跑完 tts 自动停 → 听 → 加 `--voice-ok` |
| 封面 | `work/<slug>/cover-douyin.png`（9:16，标题+右下角日期） | 再出封面自动停 → 看 → 加 `--cover-ok` |
| 画面 | `work/<slug>/video-preview.mp4`（前~12s） | 再出画面预览自动停 → 看 → 加 `--preview-ok` 出整片 |

`pipeline.mjs` 会在每个核验点**自己停下并打印提示**。Claude 必须**用 `open` 把产物打开给用户**、等用户明确说 OK，才加下一个 `--*-ok`。**不要替用户跳过核验。**

## 命令速查
```bash
node scripts/voice-setup.mjs                                  # 克隆音色(首次)
node scripts/make-storyboard.mjs 文章.md work/<slug>           # 逐句切分(原文不动)，默认 premium 高级动效
#   --cute   整片改成活泼弹跳(笨笨哒哒)层；--anim <名> 全片固定一种动效
#  → Claude 设计 meta.background + 微调 anim/idle/color/emphasis/kicker/sheen
node scripts/checks.mjs storyboard work/<slug>/storyboard.json
node scripts/pipeline.mjs work/<slug>                                       # → 背景样片后停
node scripts/pipeline.mjs work/<slug> --bg-ok                               # → 配音后停
node scripts/pipeline.mjs work/<slug> --bg-ok --voice-ok                    # → 封面后停
node scripts/pipeline.mjs work/<slug> --bg-ok --voice-ok --cover-ok         # → 画面预览后停
node scripts/pipeline.mjs work/<slug> --bg-ok --voice-ok --cover-ok --preview-ok   # → 整片
# 免费预演(不花配音钱)：任意 pipeline 命令加 --fake（占位音轨）
# 单独重跑某步：node scripts/render.mjs work/<slug> [--bg | --only cover|film | --preview]
```

## 排错
- **没声音/音色不对**：`config/voice.json` 的 voiceId 是否真实克隆 id（非占位符/预置回退）。
- **配音忽高忽低**：确认 voice.json 是 `emotion:neutral / speed:0.92 / pitch:0`，别用 happy。
- **某段字太小**：该段原文太长。`make-storyboard` 一般已切到 ≤46 字；个别超长可在 storyboard 把该段 text 在标点处再拆成两段（仍是原文，不改字）。
- **trackIn 段换行/抖动**：trackIn 只适合 ≤10 字短句（`checks` 会提示）；长句改 `riseSettle`。
- **动效太花/不够高级**：强动效(focusIn)控制在 ≤1/5 段，decode/rgbSplit/sheen 全片 ≤2–3 次，其余走 riseSettle/maskRise；premium 段 `idle` 设 `none`、别用多色 `color`。
- **渲染找不到音频**：必须用 `render.mjs`（它带 `--public-dir=<runDir>`）。
- **中文字体缺**：本机用系统中文字体（PingFang/Hiragino/Heiti/Songti），换机器若缺需安装。
- **视频太大**：Remotion 硬件编码码率高；可用 ffmpeg 再压（如 `-c:v libx264 -crf 20 -preset medium`）。
- **想换画风**：改 `meta.theme` 重跑 build+render（不必重配音；配音不变就 `--voice-ok` 直接过）。

## 产物清单（work/<slug>/）
- `storyboard.json` 逐句分镜 ｜ `durations.json` 实测时长
- `audio/<id>.mp3` 各段配音
- `film.props.json` / `cover.props.json` 渲染输入
- `cover-douyin.png` 抖音竖版封面(1080×1920) ｜ `video-preview.mp4` 画面预览 ｜ `video.mp4` 成片
