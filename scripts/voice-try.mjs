#!/usr/bin/env node
// voice-try.mjs — quick voice-tuning loop. Synthesizes the OPENING of the article as ONE
// CONTINUOUS clip (not fragment-by-fragment), so you can judge the real storytelling prosody
// and dial in voice params, then write them to config/voice.json before the full run.
//
//   node scripts/voice-try.mjs <runDir> [--speed 0.9] [--pitch 0] [--emotion neutral] [--vol 1]
//                              [--text "自定义朗读文本"] [--sec 12]
//
// Writes <runDir>/voice-sample.mp3 (one smooth clip) and opens it.

import { synthesize } from "./minimax.mjs";
import { readJSON, parseArgs, run, log, die, path, ROOT } from "./util.mjs";

function openingText(sb, targetSec) {
  // join leading beats into one continuous passage (~targetSec @ ~4.5 CJK chars/sec),
  // ending at a sentence/clause punctuation so it reads complete.
  const maxChars = Math.round(targetSec * 4.5);
  let buf = "";
  for (const s of sb.segments || []) {
    buf += s.text;
    const n = [...buf].length;
    if (n >= maxChars && /[。！？!?…，,、；;：:—]$/.test(buf)) break;
    if (n >= maxChars * 1.5) break;
  }
  return buf;
}

async function main() {
  const flags = parseArgs();
  const runDir = path.resolve(flags._[0] || "work/01-text");
  const cfg = await readJSON(path.join(ROOT, "config", "voice.json"));
  const vs = cfg.voiceSetting || {};
  const speed = flags.speed != null ? Number(flags.speed) : (vs.speed ?? 1.0);
  const pitch = flags.pitch != null ? Number(flags.pitch) : (vs.pitch ?? 0);
  const vol = flags.vol != null ? Number(flags.vol) : (vs.vol ?? 1.0);
  const emotion = flags["no-emotion"] ? undefined : (flags.emotion != null ? String(flags.emotion) : vs.emotion);
  const model = flags.model || cfg.model || "speech-02-hd";

  let text = flags.text;
  if (!text) {
    const sb = await readJSON(path.join(runDir, "storyboard.json"));
    text = openingText(sb, Number(flags.sec) || 12);
  }

  const voiceId = flags.voice || cfg.voiceId;
  const outPath = path.join(runDir, flags.out || "voice-sample.mp3");
  log(`→ 连续合成开头样片（voice=${voiceId} speed=${speed} pitch=${pitch} emotion=${emotion} model=${model}）`);
  log(`  文本（${[...text].length}字）：${text}`);
  await synthesize({
    text, voiceId, outPath, model,
    speed, vol, pitch, emotion,
    format: "mp3", sampleRate: cfg.audioSetting?.sampleRate || 32000,
    bitrate: cfg.audioSetting?.bitrate || 128000, channel: cfg.audioSetting?.channel || 1,
  });
  log(`✓ ${outPath}`);
  await run("open", [outPath]).catch(() => {});
}

main().catch((e) => die(e.message));
