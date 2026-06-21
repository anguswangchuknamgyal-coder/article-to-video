# MiniMax 海螺 配音（声音克隆 + TTS）

封装在 `scripts/minimax.mjs`（客户端）、`scripts/voice-setup.mjs`（克隆）、`scripts/tts.mjs`（逐句合成+测时长）。

## 凭证（环境变量）
- `MINIMAX_API_KEY`、`MINIMAX_GROUP_ID`（海螺控制台→账户管理）。
- 可选 `MINIMAX_BASE_URL`，默认 `https://api.minimaxi.com/v1`（国内站，人民币计费）。**别和国际站 minimax.io 混用。**
- 每个请求：`Authorization: Bearer <KEY>` 头 + `?GroupId=<ID>` 查询参数。

## 三个端点
1. 上传样本 `POST /files/upload?GroupId=`（multipart：`purpose=voice_clone` + `file`）→ 返回 `file_id`。样本要求：MP3/M4A/WAV，10 秒–5 分钟，<20MB。
2. 克隆 `POST /voice_clone?GroupId=`（JSON：`{file_id, voice_id, model, text?}`）。`voice_id` 命名：字母开头、纯字母数字、≥8 位（脚本用 `kvUser<日期><随机>`）。
3. 合成 `POST /t2a_v2?GroupId=`（JSON：`{model, text, stream:false, voice_setting:{voice_id,speed,vol,pitch,emotion?}, audio_setting:{sample_rate,bitrate,format,channel}}`）。**音频以十六进制字符串放在 `data.audio`**，`Buffer.from(hex,"hex")` 解码写盘。

## 模型与参数
- 默认 `speech-02-hd`（高质量）；可选 `speech-02-turbo`（快/省）。
- 默认音频 `format=mp3, sample_rate=32000, bitrate=128000, channel=1`。
- **语气默认：平和、平稳（用户要求，不要忽高忽低）** → `voiceSetting = { speed: 0.92, vol: 1.0, pitch: 0, emotion: "neutral" }`。
  - `emotion: "neutral"` 是关键：避免 `happy/surprised` 等带戏剧起伏的情绪。
  - `speed 0.92` 略慢，更沉稳；`pitch: 0` 音高不漂移。
  - 这些都在 `config/voice.json` 的 `voiceSetting` 里调。想更慢就降 speed(如 0.88)；想完全没有情绪起伏就保持 neutral。**别用 happy/excited，会忽高忽低。**
- 文案侧也影响语气：旁白多用陈述句和句号「。」，**少用感叹号「！」和问号「？」**——这些标点会触发音调上扬，破坏平稳感。

## config/voice.json
`voice-setup.mjs` 克隆后自动写入；核心是 `voiceId`。没有它（或仍是占位符）时，`tts.mjs` 回退预置声线 `male-qn-qingse` 先跑通流程。
```json
{ "model": "speech-02-hd", "voiceId": "kvUser…", "voiceSetting": {"speed":1.0,"vol":1.0,"pitch":0}, "audioSetting": {"sampleRate":32000,"bitrate":128000,"format":"mp3","channel":1}, "ttsConcurrency": 4 }
```

## 时长与同步
- API 不给可靠时长——`tts.mjs` 合成后用 `ffprobe` 量每段真实秒数（`durations.json`），这是音画同步的唯一真相源。

## 限流
- `tts.mjs` 内置自适应并发限制(AIMD) + 指数退避重试，识别 `429/[1002]/限流`。默认并发 4，遇限流自动减半并冷却。`--concurrency N` 可调。

## 手动验证
```bash
node scripts/minimax.mjs upload --file work/voice_reference_clean.mp3
node scripts/minimax.mjs clone  --file-id <id> --voice kvUserTest123 --text 测试
node scripts/minimax.mjs tts    --text "你好" --voice <voice_id> --out /tmp/t.mp3
```
