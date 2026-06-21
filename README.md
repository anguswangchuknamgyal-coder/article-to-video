# article-to-video（文章 → 文字动画视频）

把一篇文章做成**文字动画视频**：**逐字照读原文**（不改写）+ **你克隆的平和音色**配音 + 屏幕主角是**会蹦会动、笨笨哒哒、拟人化的文字**（kinetic typography）。再出一张 **9:16 抖音竖版封面**（图上只放标题）。每生成一个产物（配音/封面/画面）都停下让你**人工核验**，确认才继续。

独立技能，自包含。技术栈：**Remotion**（文字动效）+ **MiniMax 海螺**（个人声音克隆 TTS）+ **ffprobe**（音画同步）。无 AI 场景插画——主角就是文字。

## 一图流程
```
文章 → storyboard.json(逐句切分，原文不动)
      → 克隆音色逐句配音 + ffprobe 测真实时长   🔎核验配音
      → build 合成时间轴
      → 9:16 文字封面                          🔎核验封面
      → 画面预览(前段)                         🔎核验画面
      → Remotion 单次渲染(文字蹦跳动效+你的配音，天然同步)
      → video.mp4  +  cover-douyin.png
```

## 准备
1. 环境变量 `MINIMAX_API_KEY`、`MINIMAX_GROUP_ID`。
2. `node 18+`、`ffmpeg`/`ffprobe`。
3. 安装渲染依赖：`cd remotion && npm install`。
4. 声音样本：自备一段**你自己的**清晰录音（MP3/M4A/WAV，10 秒–5 分钟，<20MB），放到 `录音素材/` 下，再跑 `voice-setup.mjs` 克隆。

## 用法
```bash
node scripts/voice-setup.mjs                                   # 0) 首次克隆音色 → 核验音色
node scripts/make-storyboard.mjs 文章.md work/<slug> --theme warm   # 1) 逐句分镜(原文不动)
node scripts/checks.mjs storyboard work/<slug>/storyboard.json     #    校验 → 核验文本
node scripts/pipeline.mjs work/<slug>                              # 2) 出片(逐段核验)
#   依次加 --voice-ok / --cover-ok / --preview-ok 通过每个核验点
```

## 目录
- `SKILL.md` — 技能说明与工作流（含五条铁律 + 四个核验点）
- `scripts/` — make-storyboard / voice-setup / minimax / tts / build / render / checks / pipeline / banned-words
- `remotion/src/` — KineticText(文字蹦跳) / Background(氛围底) / Film / Cover(9:16) / theme / Effects
- `references/` — 分镜 schema、文字动效目录、画风 themes、流程与核验、配音细节
- `config/` — 配音配置模板（`voice.example.json`；克隆后生成的 `voice.json` 含私人声线 id，不入库）
- `work/` — 每次任务的中间产物与成片（不入库）

> 🔒 隐私说明：本仓库**不含**任何 API 密钥 / GroupID / 克隆声线 id，也**不含**个人录音（`录音素材/`）、文章原稿（`文章/`）、成品视频（`成品/`）和运行产物（`work/`）——这些都被 `.gitignore` 排除。凭证一律走环境变量 `MINIMAX_API_KEY` / `MINIMAX_GROUP_ID`。

详见 `SKILL.md` 与 `references/`。

## License

MIT
