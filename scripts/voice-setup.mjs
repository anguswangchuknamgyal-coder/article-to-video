#!/usr/bin/env node
// voice-setup.mjs — one-time: clone a reference recording into a MiniMax custom voice.
//   node scripts/voice-setup.mjs <reference-audio>   (defaults to 录音素材/IMG_0456.mp3)
// Flow: regularize (mono/44.1k/loudnorm, drop album art) -> require >=10s -> upload -> clone
//       -> write config/voice.json -> synth a test sample for the user to approve.

import { uploadVoiceFile, cloneVoice, synthesize } from "./minimax.mjs";
import { run, probeDuration, ensureDir, exists, readJSON, writeJSON, ROOT, WORK, log, die, path } from "./util.mjs";

const CONFIG_PATH = path.join(ROOT, "config", "voice.json");
const CONFIG_EXAMPLE = path.join(ROOT, "config", "voice.example.json");

// Custom voice_id rules: letter-start, alphanumeric, comfortably >= 8 chars.
function genVoiceId() {
  const ts = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 8);
  return `kvUser${ts}${rand}`;
}

// Normalize an arbitrary recording for cloning: mono, 44.1k, loudness-normalized,
// album-art/video stream dropped (-vn), capped at 5 minutes.
async function regularizeAudio(input, output, maxSeconds = 300) {
  const { code, err } = await run("ffmpeg", [
    "-y", "-i", input, "-vn", "-ac", "1", "-ar", "44100",
    "-t", String(maxSeconds), "-af", "loudnorm", "-b:a", "192k", output,
  ]);
  if (code !== 0) throw new Error(`ffmpeg 规整音频失败: ${err.slice(-300)}`);
  return output;
}

async function main() {
  const input = process.argv[2]
    || (await exists(path.join(ROOT, "录音素材", "IMG_0456.mp3")) ? path.join(ROOT, "录音素材", "IMG_0456.mp3") : path.join(ROOT, "IMG_0456.mp3"));
  if (!(await exists(input))) die(`参考音频不存在: ${input}\n用法: node scripts/voice-setup.mjs <reference-audio>`);

  await ensureDir(WORK);
  const cleaned = path.join(WORK, "voice_reference_clean.mp3");

  log("→ 规整音频（mono / 44.1k / 响度归一 / 去封面图）…");
  await regularizeAudio(input, cleaned);
  const dur = await probeDuration(cleaned);
  if (dur < 10) die(`样本太短(${dur.toFixed(1)}s)，需 ≥ 10 秒。`);
  log(`  时长 ${dur.toFixed(1)}s ✓`);

  log("→ 上传样本到 MiniMax…");
  const fileId = await uploadVoiceFile(cleaned);
  log(`  file_id = ${fileId}`);

  const voiceId = genVoiceId();
  log(`→ 克隆声音 voice_id = ${voiceId} …`);
  await cloneVoice({ fileId, voiceId, text: "你好，这是我的克隆声音测试。" });

  let base = {};
  try { base = await readJSON(CONFIG_EXAMPLE); } catch {}
  delete base._comment;
  const config = { ...base, voiceId };
  await writeJSON(CONFIG_PATH, config);
  log(`→ 已写入 ${CONFIG_PATH}`);

  try {
    const testOut = path.join(WORK, "voice_test.mp3");
    const vs = config.voiceSetting || {};
    // Preview with the SAME calm/steady settings tts.mjs will use, so 试听 matches the final tone.
    await synthesize({
      text: "克隆完成，这是用你的声音合成的一句测试。语气平和，语速平稳。",
      voiceId, outPath: testOut, model: config.model || "speech-02-hd",
      speed: vs.speed ?? 0.92, vol: vs.vol ?? 1.0, pitch: vs.pitch ?? 0, emotion: vs.emotion ?? "neutral",
    });
    log(`✓ 试听样本: ${testOut}  （请人工试听确认音色平和、语气平稳后再继续）`);
  } catch (e) {
    log(`(试听合成跳过/失败: ${e.message})`);
  }
}

main().catch((e) => die(e.message));
