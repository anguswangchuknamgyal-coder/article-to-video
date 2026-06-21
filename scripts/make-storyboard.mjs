#!/usr/bin/env node
// make-storyboard.mjs — split an article into a VERBATIM storyboard (requirement #1: 朗读原文，
// 不改写). Extracts the title from the first markdown heading, splits the body into sentence-
// sized phrase-beats WITHOUT rewriting a single character, and assigns each beat a high-end
// "pure-text PPT / keynote" animation by default (premium-first), with the cute/bouncy layer
// available via --cute.
//
//   node scripts/make-storyboard.mjs <article.md> <runDir> [--theme warm] [--anim riseSettle] [--max 36] [--cute]
//
// Claude (visual-design expert) then adds a bespoke meta.background + tweaks per-beat anim/
// emphasis/kicker/sheen — but the `text` stays the author's exact words (verbatim).

import { readText, writeJSON, ensureDir, parseArgs, log, die, isMain, path } from "./util.mjs";

// ---- deterministic per-beat RNG (so reruns are stable; no Math.random) ----
function hashString(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngFor(s) { let a = hashString(s) >>> 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

// Split a paragraph by PUNCTUATION / natural pauses into short phrase-beats, KEEPING the
// punctuation and never altering characters (requirement: 按标点或语气停顿切分). Each beat is
// roughly one breath (≈min..max chars): break at a pause once long enough, always at sentence end.
function splitByPauses(paragraph, min = 5, max = 22) {
  const toks = paragraph.split(/(?<=[。！？!?…，,、；;：:—])/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  let buf = "";
  const isEnd = (t) => /[。！？!?…]$/.test(t);
  for (const t of toks) {
    buf += t;
    const len = [...buf].length;
    if (isEnd(t) || len >= max || (len >= min && /[，,、；;：:—]$/.test(t))) { out.push(buf); buf = ""; }
  }
  if (buf) out.push(buf);
  return out;
}

// cute/bouncy entrances + idles (opt-in via --cute; preserves the playful "笨笨哒哒" look).
// Interleaves the new rotate/jump family (tumble/cartwheel/flipX/coin/helix/jackbox/boing/vortex)
// with the originals so a cute pass keeps cycling through varied spins & hops.
const CUTE = ["bounce", "tumble", "hop", "coin", "wave", "cartwheel", "pop", "flipX", "scroll", "helix", "elastic", "boing", "drop", "vortex", "zoom", "jackbox", "wobble", "roll", "flip", "spin"];
const CUTE_IDLES = ["jiggle", "float", "tada", "wave", "sway", "jello", "jiggle", "pulse"];
const PREMIUM = ["riseSettle", "focusIn", "maskRise", "maskWipeLR", "trackIn", "monolabel", "clauseBuild", "quoteFrame", "rgbSplit", "depthPush", "unfold", "stampIn", "charFocus", "decode", "terminal"];
const ALL_ANIMS = new Set([...CUTE, ...PREMIUM]);
// varied narrative rotation so no single move dominates (richer than the old 55% riseSettle)
const NARR = ["riseSettle", "maskRise", "maskWipeLR", "depthPush", "unfold", "maskRise", "riseSettle", "depthPush", "maskWipeLR", "focusIn"];
// block reveals that pair well with a one-shot specular sheen
const SHEENABLE = new Set(["riseSettle", "focusIn", "depthPush", "stampIn", "maskRise", "trackIn"]);

const clauseCount = (t) => t.split(/(?<=[，,、；;])/).map((s) => s.trim()).filter(Boolean).length;
const isQuote = (t) => /[「」『』“”"']/.test(t);
const isData = (t) => /[0-9]/.test(t) || /[%％]/.test(t);

// PREMIUM-FIRST, RICH & VARIED content-keyed picker — keynote-grade but spread across the whole
// premium palette (so it never feels monotonous), with content-fit specials (金句→quoteFrame/
// stampIn, short→trackIn/charFocus/depthPush, data→decode) + a few one-shot sheens. Deterministic.
function makePicker() {
  let i = 0, sinceStrong = 9, decodeBudget = 2, sheenBudget = 4;
  return function pick(text, id) {
    i += 1;
    const L = [...text].length;
    const cc = clauseCount(text);
    const r = rngFor(id);
    const ender = /[。！？!?…]$/.test(text.trim());
    sinceStrong += 1;
    const strong = () => { sinceStrong = 0; };
    let anim;

    if (cc >= 2 && L >= 12) anim = "clauseBuild";                                  // multi-clause → build in time
    else if (isData(text)) anim = (decodeBudget > 0 && L <= 16 && r < 0.6) ? (decodeBudget--, "decode") : "maskWipeLR";
    else if (isQuote(text) || (ender && L <= 14 && r < 0.5))                       // 金句 / quoted
      anim = r < 0.4 ? "quoteFrame" : r < 0.72 ? "stampIn" : (sinceStrong >= 3 ? (strong(), "focusIn") : "riseSettle");
    else if (L <= 10) { const o = ["trackIn", "charFocus", "stampIn", "depthPush"]; anim = o[Math.floor(r * o.length)]; }
    else if (ender && sinceStrong >= 4 && r < 0.5) { strong(); anim = r < 0.3 ? "focusIn" : "depthPush"; } // strong close
    else anim = NARR[i % NARR.length];                                            // varied narrative rotation

    // one-shot specular sheen: the opening beat + a few sprinkled block reveals
    let sheen = false;
    if (sheenBudget > 0 && SHEENABLE.has(anim) && (i === 1 || rngFor(id + "s") < 0.05)) { sheen = true; sheenBudget--; }
    return { anim, sheen };
  };
}

async function main() {
  const flags = parseArgs();
  const [articlePath, runDir] = flags._;
  if (!articlePath || !runDir) die("用法: node scripts/make-storyboard.mjs <article.md> <runDir> [--theme warm] [--anim riseSettle] [--max 36] [--cute]");

  const raw = await readText(articlePath);
  const lines = raw.split(/\r?\n/);

  // title = first markdown heading; subtitle = second heading if present
  let title = "", subtitle = "";
  const headings = lines.filter((l) => /^#{1,6}\s+/.test(l)).map((l) => l.replace(/^#{1,6}\s+/, "").trim());
  if (headings.length) title = headings[0];
  if (headings.length > 1) subtitle = headings[1];

  // body = non-heading, non-empty lines; strip leading full-width indentation (　　)
  const bodyParas = lines
    .filter((l) => !/^#{1,6}\s+/.test(l))
    .map((l) => l.replace(/^[\s　]+/, "").trim())
    .filter(Boolean);

  const cute = !!flags.cute;
  const fixedAnim = flags.anim && ALL_ANIMS.has(flags.anim) ? flags.anim : null;
  const max = Number(flags.max) || 0;
  const pick = makePicker();

  const segments = [];
  let n = 0;
  for (const para of bodyParas) {
    for (const beat of splitByPauses(para)) {
      n += 1;
      const id = `s${String(n).padStart(2, "0")}`;
      let anim, idle, sheen = false;
      if (fixedAnim) { anim = fixedAnim; idle = "none"; }
      else if (cute) { anim = CUTE[(n - 1) % CUTE.length]; idle = CUTE_IDLES[(n - 1) % CUTE_IDLES.length]; }
      else { const p = pick(beat, id); anim = p.anim; sheen = p.sheen; idle = "none"; } // premium = stillness; idle off
      const seg = {
        id,
        text: beat,                                  // VERBATIM — do not edit
        emphasis: [],
        anim,
        idle,
        pauseAfterMs: /[。！？!?…]$/.test(beat) ? 320 : /[，,、；;：:—]$/.test(beat) ? 150 : 200,
      };
      if (sheen) seg.sheen = true;
      segments.push(seg);
      if (max && segments.length >= max) break;
    }
    if (max && segments.length >= max) break;
  }

  const sb = {
    // meta.theme is a fallback preset. The SKILL workflow expects Claude (visual-design expert)
    // to ADD a bespoke meta.background per article, then the user approves it at the bg gate.
    // colorMode only matters for cute beats; premium beats force single-ink (fg + one accent).
    meta: { title, subtitle, theme: flags.theme || "warm", colorMode: cute ? "accentbeat" : "accentbeat", fps: 30, width: 1920, height: 1080, lang: "zh" },
    cover: { title, subtitle, accentWords: [] },
    segments,
  };
  await ensureDir(runDir);
  await writeJSON(path.join(runDir, "storyboard.json"), sb);
  const premiumN = segments.filter((s) => !CUTE.includes(s.anim)).length;
  log(`✓ storyboard.json：${segments.length} 段（逐句照读，未改写）。标题：「${title}」`);
  log(`  风格：${cute ? "cute 笨笨哒哒（每段轮换弹跳动效）" : `premium 高级（${premiumN}/${segments.length} 段走 keynote 动效，默认 idle:none）`}`);
  log(`  下一步：Claude 设计 meta.background + 微调每段 anim/emphasis/kicker/sheen（text 保持原文）。`);
}

if (isMain(import.meta.url)) main().catch((e) => die(e.message));
