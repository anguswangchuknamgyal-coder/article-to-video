#!/usr/bin/env node
// build.mjs — merge storyboard beats + measured per-SENTENCE TTS durations into Remotion inputProps.
// Audio is ONE continuous clip per sentence (smooth storytelling). The short text-beats are timed
// INSIDE each sentence proportionally to their character counts, with a lead before the sentence
// and a pause after it — so beats flow with no inter-beat gaps (the cause of the old choppiness).
//
//   node scripts/build.mjs <runDir>
// Reads:  <runDir>/storyboard.json, <runDir>/durations.json (sentences[])
// Writes: <runDir>/film.props.json  and  <runDir>/cover.props.json

import { readJSON, writeJSON, parseArgs, log, die, path, groupSentences } from "./util.mjs";

const LEAD_FRAMES = 10;   // text appears this many frames before the sentence's voice
const MIN_BEAT = 6;       // a beat shows at least this many frames
const CUTE = ["bounce", "hop", "pop", "drop", "wobble", "roll", "spin", "shake", "scroll", "flip", "elastic", "scatter", "zoom", "swing", "wave", "typewriter", "tumble", "cartwheel", "flipX", "coin", "helix", "jackbox", "boing", "vortex"];
const PREMIUM = ["riseSettle", "focusIn", "maskRise", "maskWipeLR", "trackIn", "monolabel", "clauseBuild", "quoteFrame", "rgbSplit", "depthPush", "unfold", "stampIn", "charFocus", "decode", "terminal"];
const ANIMS = new Set([...CUTE, ...PREMIUM]);

// split `total` frames across `weights`, each >= min, summing EXACTLY to total
function distribute(total, weights, min) {
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const arr = weights.map((w) => Math.max(min, Math.round((total * w) / sumW)));
  let diff = total - arr.reduce((a, b) => a + b, 0);
  const order = arr.map((_, i) => i).sort((a, b) => arr[b] - arr[a]);
  for (let k = 0; diff !== 0 && k < 1e6; k++) {
    const i = order[k % order.length];
    if (diff > 0) { arr[i]++; diff--; }
    else if (arr[i] > min) { arr[i]--; diff++; }
  }
  return arr;
}

async function main() {
  const flags = parseArgs();
  const runDir = flags._[0];
  if (!runDir) die("用法: node scripts/build.mjs <runDir>");

  const sb = await readJSON(path.join(runDir, "storyboard.json"));
  const dur = await readJSON(path.join(runDir, "durations.json"));
  const fps = dur.fps || sb.meta?.fps || 30;
  const width = sb.meta?.width || 1920;
  const height = sb.meta?.height || 1080;
  const theme = sb.meta?.theme || "warm";
  const background = sb.meta?.background || null;
  const metaIdle = sb.meta?.idle || null;
  const metaColor = sb.meta?.colorMode || null;
  const durList = dur.sentences || [];
  const durById = new Map(durList.map((s) => [s.id, s]));

  // production date for the cover (bottom-right). Real run-day; format YYYY.MM.DD.
  const now = new Date();
  const prodDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;

  const groups = groupSentences(sb.segments || []);
  let cursor = 0, beatCount = 0;
  const sentences = [];
  groups.forEach((g, i) => {
    const sid = `sent${String(i + 1).padStart(2, "0")}`;
    const d = durById.get(sid) || durList[i];
    if (!d) die(`durations.json 缺少 ${sid} 的时长（先跑 tts.mjs）`);
    const audioFrames = Math.max(1, Math.ceil(d.durationSec * fps));
    const last = g[g.length - 1];
    const pauseFrames = Math.max(0, Math.round(((last.pauseAfterMs || 0) / 1000) * fps));
    const weights = g.map((b) => Math.max(1, [...String(b.text)].length));
    const shares = distribute(audioFrames, weights, MIN_BEAT);
    const beats = g.map((b, j) => ({
      id: b.id,
      text: b.text,
      emphasis: b.emphasis || [],
      anim: ANIMS.has(b.anim) ? b.anim : "riseSettle",
      idle: b.idle || metaIdle || undefined,
      color: b.color || metaColor || undefined,
      kicker: b.kicker || undefined,
      sheen: b.sheen || undefined,
      durationFrames: shares[j],
    }));
    // lead before the sentence (on first beat) + pause after (on last beat) — text fills the slot
    beats[0].durationFrames += LEAD_FRAMES;
    beats[beats.length - 1].durationFrames += pauseFrames;
    const slotFrames = beats.reduce((a, b) => a + b.durationFrames, 0); // = lead + audioFrames + pause
    sentences.push({ id: sid, audio: d.audio, leadFrames: LEAD_FRAMES, audioFrames, pauseFrames, slotFrames, startFrame: cursor, beats });
    cursor += slotFrames;
    beatCount += beats.length;
  });
  const totalFrames = cursor;

  const metaOut = { title: sb.meta?.title || "", subtitle: sb.meta?.subtitle || "", theme, lang: sb.meta?.lang || "zh", fps, width, height };
  if (background) metaOut.background = background;
  if (metaIdle) metaOut.idle = metaIdle;
  if (metaColor) metaOut.colorMode = metaColor;
  await writeJSON(path.join(runDir, "film.props.json"), { meta: metaOut, totalFrames, sentences });
  log(`✓ film.props.json：${sentences.length} 句 / ${beatCount} 段，共 ${totalFrames} 帧（${(totalFrames / fps).toFixed(1)}s @${fps}fps，bg=${background?.name || theme}）`);

  if (sb.cover) {
    const coverContent = {
      title: sb.cover.title || sb.meta?.title || "",
      subtitle: sb.cover.subtitle || "",
      accentWords: sb.cover.accentWords || [],
      kicker: sb.cover.kicker || undefined,
      hook: sb.cover.hook || undefined,
      date: prodDate,
    };
    const baseMeta = background ? { theme, background } : { theme };
    // 抖音竖版 9:16
    await writeJSON(path.join(runDir, "cover.props.json"), { meta: { ...baseMeta, width: 1080, height: 1920 }, cover: coverContent });
    // YouTube 横版 16:9
    await writeJSON(path.join(runDir, "cover-yt.props.json"), { meta: { ...baseMeta, width: 1920, height: 1080 }, cover: coverContent });
    log(`✓ cover.props.json (9:16) + cover-yt.props.json (16:9)（标题 + 日期 ${prodDate}）`);
  }
}

main().catch((e) => die(e.message));
