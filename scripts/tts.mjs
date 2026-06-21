#!/usr/bin/env node
// tts.mjs — synthesize narration with the cloned voice as ONE CONTINUOUS clip PER SENTENCE
// (smooth, connected storytelling — NOT fragment-by-fragment, which sounds choppy/robotic), then
// measure REAL clip durations with ffprobe (the single source of truth for A/V sync).
//
//   node scripts/tts.mjs <runDir> [--concurrency N] [--fake] [--placeholder] [--resume] [--sample [sec]]
//
// Reads:  <runDir>/storyboard.json   (meta + segments[] = short phrase-beats)
// Writes: <runDir>/audio/sentNN.<fmt>  and  <runDir>/durations.json
//   durations.json = { fps, sentences: [{ id, audio, text, durationSec, beatIds }] }

import { synthesize } from "./minimax.mjs";
import { createAdaptiveLimiter } from "./rate-limit.mjs";
import {
  run, probeDuration, readJSON, writeJSON, ensureDir, exists, parseArgs,
  sleep, log, die, fs, path, ROOT, groupSentences,
} from "./util.mjs";

const PRESET_FALLBACK = "male-qn-qingse"; // used only until the user clones their own voice

async function loadVoiceConfig(flags) {
  const cfgPath = path.join(ROOT, "config", "voice.json");
  const examplePath = path.join(ROOT, "config", "voice.example.json");
  let cfg = {}, usedExample = false;
  try { cfg = await readJSON(cfgPath); }
  catch { try { cfg = await readJSON(examplePath); usedExample = true; } catch {} }
  delete cfg._comment;
  const vs = cfg.voiceSetting || {}, as = cfg.audioSetting || {};

  let voiceId = flags.voice || cfg.voiceId;
  if (!voiceId || /REPLACE_WITH/i.test(voiceId)) {
    voiceId = PRESET_FALLBACK;
    log(`⚠ 未配置克隆声线，回退预置声线 ${PRESET_FALLBACK}（先跑通流程，克隆后再换）。`);
  } else if (usedExample && !flags.voice) {
    log("⚠ 未找到 config/voice.json，使用示例默认设置。");
  }
  return {
    voiceId,
    model: flags.model || cfg.model || "speech-02-hd",
    speed: vs.speed ?? 1.0, vol: vs.vol ?? 1.0, pitch: vs.pitch ?? 0, emotion: vs.emotion,
    format: as.format || "mp3", sampleRate: as.sampleRate || 32000,
    bitrate: as.bitrate || 128000, channel: as.channel || 1,
    concurrency: Number(flags.concurrency) || cfg.ttsConcurrency || 4,
  };
}

function estimateSpeechSec(text) {
  const n = [...String(text).trim()].length;
  return Math.max(0.8, Math.round((n / 4.5) * 100) / 100); // ~4.5 CJK chars/sec
}
async function fakeSynthesize(text, outPath) {
  const sec = estimateSpeechSec(text);
  await run("ffmpeg", ["-y", "-f", "lavfi", "-i", `sine=frequency=220:duration=${sec}`,
    "-af", "volume=0.04", "-ar", "32000", "-ac", "1", "-b:a", "128k", outPath]);
}

async function withRetry(fn, { retries = 6, baseMs = 800, label = "", onRateLimit } = {}) {
  let attempt = 0;
  for (;;) {
    try { return await fn(); }
    catch (e) {
      const msg = String(e?.message || e);
      const rateLimited = /\b429\b|\[1002\]|限流|rate.?limit/i.test(msg);
      const retryable = rateLimited || /ECONNRESET|ETIMEDOUT|fetch failed|socket hang up|terminated|other side closed|UND_ERR|EPIPE/i.test(msg);
      if (rateLimited && onRateLimit) onRateLimit();
      if (!retryable || attempt >= retries) throw e;
      const factor = rateLimited ? 1500 : baseMs;
      const delay = Math.round(factor * 2 ** attempt * (0.7 + Math.random() * 0.6));
      attempt++;
      log(`  ↻ 重试 ${label}（第 ${attempt} 次, ${delay}ms): ${msg.slice(0, 90)}`);
      await sleep(delay);
    }
  }
}

async function main() {
  const flags = parseArgs();
  const runDir = flags._[0];
  if (!runDir) die("用法: node scripts/tts.mjs <runDir> [--concurrency N] [--fake] [--placeholder] [--resume] [--sample [sec]]");
  const sb = await readJSON(path.join(runDir, "storyboard.json"));
  const fps = sb.meta?.fps || 30;
  const beats = sb.segments || [];
  if (!beats.length) die("storyboard.json 没有 segments");

  const cfg = await loadVoiceConfig(flags);
  const fake = flags.fake || process.env.A2V_TTS_FAKE === "1";
  const placeholder = flags.placeholder;
  const resume = flags.resume;
  const ext = cfg.format || "mp3";
  const audioDir = path.join(runDir, "audio");
  await ensureDir(audioDir);

  // group beats into SENTENCES — one continuous synthesis each (smooth storytelling)
  const sentences = groupSentences(beats).map((g, i) => {
    const id = `sent${String(i + 1).padStart(2, "0")}`;
    return { id, audio: `audio/${id}.${ext}`, text: g.map((b) => b.text).join(""), beatIds: g.map((b) => b.id) };
  });

  const doSynth = (s, out) => withRetry(
    () => fake ? fakeSynthesize(s.text, out) : synthesize({
      text: s.text, voiceId: cfg.voiceId, outPath: out, model: cfg.model,
      speed: cfg.speed, vol: cfg.vol, pitch: cfg.pitch, emotion: cfg.emotion,
      format: cfg.format, sampleRate: cfg.sampleRate, bitrate: cfg.bitrate, channel: cfg.channel,
    }),
    { label: s.id, onRateLimit: () => {} }
  );

  // Placeholder mode: estimate durations only (timing preview, no API spend).
  if (placeholder) {
    const out = { fps, sentences: sentences.map((s) => ({ ...s, durationSec: estimateSpeechSec(s.text) })) };
    await writeJSON(path.join(runDir, "durations.json"), out);
    log(`✓ 占位时长 durations.json（${sentences.length} 句，未合成音频）`);
    return;
  }

  // Sample mode: synth leading sentences until ~N seconds, concat -> voice-sample.mp3, then STOP —
  // so the user can confirm the cloned voice BEFORE the full (~10 min) run. Full run reuses via --resume.
  if (flags.sample) {
    const sampleSec = Number(flags.sample) > 1 ? Number(flags.sample) : 10;
    log(`→ 先合成约 ${sampleSec}s 语音样片（连续讲故事，确认音色后再合成全文）…`);
    const picked = [];
    let acc = 0;
    for (const s of sentences) {
      const out = path.join(runDir, s.audio);
      let dur;
      if ((await exists(out)) && (await fs.stat(out)).size > 0) dur = await probeDuration(out);
      else { await doSynth(s, out); dur = await probeDuration(out); }
      picked.push(out); acc += dur;
      log(`  ✓ ${s.id}  ${dur.toFixed(2)}s（样片累计 ${acc.toFixed(1)}s）`);
      if (acc >= sampleSec) break;
    }
    const listFile = path.join(runDir, "_sample_concat.txt");
    await fs.writeFile(listFile, picked.map((p) => `file '${p}'`).join("\n"));
    const sampleOut = path.join(runDir, "voice-sample.mp3");
    await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-c:a", "libmp3lame", "-q:a", "2", sampleOut]);
    await fs.rm(listFile, { force: true });
    log(`✓ 语音样片 → ${sampleOut}（前 ${picked.length} 句，共 ${acc.toFixed(1)}s）`);
    return;
  }

  // Full run.
  const seed = Math.max(2, Math.min(cfg.concurrency || 4, 5));
  const limiter = createAdaptiveLimiter({ start: seed, max: Math.max(seed, 6) });
  log(`→ 合成 ${sentences.length} 句旁白（连续；voice=${cfg.voiceId}, model=${cfg.model}${fake ? ", FAKE" : ""}）…`);

  await Promise.all(sentences.map((s) => limiter.schedule(async () => {
    const out = path.join(runDir, s.audio);
    if (resume && (await exists(out)) && (await fs.stat(out)).size > 0) {
      s._dur = await probeDuration(out);
      return;
    }
    await withRetry(
      () => fake ? fakeSynthesize(s.text, out) : synthesize({
        text: s.text, voiceId: cfg.voiceId, outPath: out, model: cfg.model,
        speed: cfg.speed, vol: cfg.vol, pitch: cfg.pitch, emotion: cfg.emotion,
        format: cfg.format, sampleRate: cfg.sampleRate, bitrate: cfg.bitrate, channel: cfg.channel,
      }),
      { label: s.id, onRateLimit: limiter.penalize }
    );
    s._dur = await probeDuration(out);
    log(`  ✓ ${s.id}  ${s._dur.toFixed(2)}s`);
  })));

  const out = { fps, sentences: sentences.map((s) => ({ id: s.id, audio: s.audio, text: s.text, durationSec: s._dur, beatIds: s.beatIds })) };
  await writeJSON(path.join(runDir, "durations.json"), out);
  const total = out.sentences.reduce((a, b) => a + (b.durationSec || 0), 0);
  log(`✓ 全部合成完成，${sentences.length} 句，总旁白约 ${total.toFixed(1)}s → durations.json`);
}

main().catch((e) => die(e.message));
