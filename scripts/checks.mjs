#!/usr/bin/env node
// checks.mjs — objective gate checks for the text-animation skill. Prints a verdict JSON;
// exit 0 = pass, 1 = fail.
//   node scripts/checks.mjs storyboard <storyboard.json>
//   node scripts/checks.mjs build     <runDir>
//   node scripts/checks.mjs final     <runDir>

import { readJSON, exists, probeDuration, parseArgs, run, die, path } from "./util.mjs";
import { scanStoryboard } from "./banned-words.mjs";

const THEMES = new Set([
  "warm", "ink", "candy", "ocean", "forest", "mono",
  "noir", "cyberpunk", "tron", "matrix", "dune",
  "synthwave", "vaporwave", "miami", "film",
  "aurora", "cosmos", "nebula", "starrynight",
  "klein", "rothko", "gold", "swiss",
  "shanshui", "ukiyoe", "crimson", "wabi",
  "sakura", "autumn", "winter", "mint", "emerald",
]);
const CUTE = ["bounce", "hop", "pop", "drop", "wobble", "roll", "spin", "shake", "scroll", "flip", "elastic", "scatter", "zoom", "swing", "wave", "typewriter", "tumble", "cartwheel", "flipX", "coin", "helix", "jackbox", "boing", "vortex"];
const PREMIUM = ["riseSettle", "focusIn", "maskRise", "maskWipeLR", "trackIn", "monolabel", "clauseBuild", "quoteFrame", "rgbSplit", "depthPush", "unfold", "stampIn", "charFocus", "decode", "terminal"];
const PREMIUM_SET = new Set(PREMIUM);
const ANIMS = new Set([...CUTE, ...PREMIUM]);
const IDLES = new Set(["jiggle", "shake", "wave", "pulse", "sway", "float", "tada", "jello", "none"]);
const COLORS = new Set(["accentbeat", "gradient", "cycle", "duotone", "rainbow"]);

function verdict(gate, checks, issues) {
  const ok = checks.every((c) => c.ok) && issues.filter((i) => i.severity === "blocker").length === 0;
  return { gate, verdict: ok ? "pass" : "fail", checks, issues };
}

async function checkStoryboard(file) {
  const checks = [], issues = [];
  const sb = await readJSON(file);
  const add = (name, ok, detail = "") => checks.push({ name, ok, detail });

  add("meta.title", !!sb.meta?.title, sb.meta?.title || "缺失");
  const hasBg = !!(sb.meta?.background?.colors?.length);
  add("有背景设计/画风", hasBg || THEMES.has(sb.meta?.theme), hasBg ? `自定义背景「${sb.meta.background.name || "未命名"}」` : `预置 ${sb.meta?.theme}`);
  if (!hasBg) issues.push({ severity: "minor", what: "未设计专属 meta.background（用了预置画风）。建议作为视觉设计专家给本篇定制背景，再走背景审核网关。" });
  add("meta.fps>0", sb.meta?.fps > 0, String(sb.meta?.fps));
  add("meta 尺寸", (sb.meta?.width || 0) > 0 && (sb.meta?.height || 0) > 0, `${sb.meta?.width}x${sb.meta?.height}`);

  const segs = sb.segments || [];
  add("有分镜", segs.length > 0, `${segs.length} 段`);
  const ids = new Set();
  let premiumN = 0, accentN = 0;
  const ACCENT = new Set(["rgbSplit", "decode"]); // strong/expensive moves — cap per video
  for (const s of segs) {
    const tag = s.id || "(无id)";
    if (!s.id) issues.push({ severity: "blocker", seg: tag, what: "缺少 id" });
    else if (ids.has(s.id)) issues.push({ severity: "blocker", seg: tag, what: "id 重复" });
    ids.add(s.id);
    if (!s.text || !s.text.trim()) issues.push({ severity: "blocker", seg: tag, what: "text 为空" });
    if (s.anim && !ANIMS.has(s.anim)) issues.push({ severity: "major", seg: tag, what: `anim 非法: ${s.anim}` });
    if (s.idle && !IDLES.has(s.idle)) issues.push({ severity: "major", seg: tag, what: `idle 非法: ${s.idle}` });
    if (s.color && !COLORS.has(s.color)) issues.push({ severity: "major", seg: tag, what: `color 非法: ${s.color}` });
    if (s.text && [...s.text].length > 46) issues.push({ severity: "minor", seg: tag, what: `单段 ${[...s.text].length} 字偏长，屏幕字会偏小，建议拆句` });
    if (PREMIUM_SET.has(s.anim)) premiumN++;
    if (ACCENT.has(s.anim)) accentN++;
    if (s.sheen) accentN++;
    if (s.anim === "trackIn" && s.text && [...s.text].length > 10) issues.push({ severity: "minor", seg: tag, what: `trackIn 适合 ≤10 字短句（本段 ${[...s.text].length} 字，字距动画可能换行）→ 建议 riseSettle` });
  }
  add("无重复/空分镜", issues.filter((i) => i.severity === "blocker").length === 0, "");
  add("高级动效占比", true, `premium ${premiumN}/${segs.length}`);
  if (accentN > 3) issues.push({ severity: "minor", what: `强动效(decode/rgbSplit/sheen) 共 ${accentN} 处，偏多。建议全片 ≤2–3 处，留给标题/金句/数据，其余走平稳的 riseSettle/maskRise/focusIn。` });
  add("有封面标题", !!sb.cover?.title, sb.cover?.title || "缺失");

  // banned words: informational only (verbatim article — do NOT auto-edit)
  const report = scanStoryboard(sb);
  add("合规扫描", true, report.length ? `${report.length} 处可留意（仅提示）` : "无风险词");
  for (const r of report) issues.push({ severity: "minor", seg: r.where, what: `合规可留意: ${r.term}（你定夺是否调整原文）` });

  return verdict("storyboard", checks, issues);
}

async function checkBuild(runDir) {
  const checks = [], issues = [];
  const add = (name, ok, detail = "") => checks.push({ name, ok, detail });
  const propsFile = path.join(runDir, "film.props.json");
  add("durations.json", await exists(path.join(runDir, "durations.json")));
  add("film.props.json", await exists(propsFile));
  if (await exists(propsFile)) {
    const p = await readJSON(propsFile);
    add("totalFrames>0", p.totalFrames > 0, String(p.totalFrames));
    const sents = p.sentences || [];
    let missingAudio = 0, zero = 0;
    for (const s of sents) {
      if (!(await exists(path.join(runDir, s.audio)))) { missingAudio++; issues.push({ severity: "blocker", seg: s.id, what: `缺音频 ${s.audio}` }); }
      if (!(s.audioFrames > 0)) { zero++; issues.push({ severity: "blocker", seg: s.id, what: "audioFrames=0" }); }
    }
    add("全部配音就位", missingAudio === 0, `缺 ${missingAudio}`);
    add("全部时长有效", zero === 0, `异常 ${zero}`);
    add("句/段统计", true, `${sents.length} 句 / ${sents.reduce((a, s) => a + (s.beats?.length || 0), 0)} 段`);
  }
  return verdict("build", checks, issues);
}

async function checkFinal(runDir) {
  const checks = [], issues = [];
  const add = (name, ok, detail = "") => checks.push({ name, ok, detail });
  const video = path.join(runDir, "video.mp4");
  const cover = path.join(runDir, "cover-douyin.png");
  add("video.mp4 存在", await exists(video));
  if (await exists(video)) {
    const dur = await probeDuration(video);
    add("视频时长>0", dur > 0, `${dur.toFixed(1)}s`);
    const props = path.join(runDir, "film.props.json");
    if (await exists(props)) {
      const p = await readJSON(props);
      const expect = p.totalFrames / (p.meta.fps || 30);
      add("时长接近预期", Math.abs(dur - expect) < Math.max(1.5, expect * 0.1), `实际 ${dur.toFixed(1)}s / 预期 ${expect.toFixed(1)}s`);
      const { out } = await run("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", video]);
      add("含音轨", out.trim().includes("audio"), out.trim() || "无音轨");
    }
  }
  add("cover-douyin.png 存在", await exists(cover));
  if (await exists(cover)) {
    const { out } = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=s=x:p=0", cover]);
    add("封面为 9:16", out.trim() === "1080x1920", out.trim());
  }
  return verdict("final", checks, issues);
}

async function main() {
  const flags = parseArgs();
  const [stage, target] = flags._;
  if (!stage || !target) die("用法: node scripts/checks.mjs <storyboard|build|final> <file|runDir>");
  let v;
  if (stage === "storyboard") v = await checkStoryboard(target);
  else if (stage === "build") v = await checkBuild(target);
  else if (stage === "final") v = await checkFinal(target);
  else die(`未知阶段: ${stage}`);
  console.log(JSON.stringify(v, null, 2));
  process.exit(v.verdict === "pass" ? 0 : 1);
}

main().catch((e) => die(e.message));
