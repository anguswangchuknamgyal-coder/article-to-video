#!/usr/bin/env node
// render.mjs — render the full film (one pass, audio synced) and the Douyin cover still.
//
//   node scripts/render.mjs <runDir> [--draft] [--preview [frames]] [--concurrency N] [--only film|cover]
//
// --preview renders only the first ~12s (or N frames) to video-preview.mp4 — for the human
// "画面" verify gate before committing to the full render.
// Uses the Remotion CLI binary with cwd=remotion/ and --public-dir=<runDir> so that
// staticFile("images/..") / staticFile("audio/..") resolve to the per-run directory.
// Single Film composition => inherent A/V sync (no concat, no audio-drift workaround).

import { run, exists, parseArgs, readJSON, writeJSON, log, die, ROOT, path } from "./util.mjs";

const REMOTION_DIR = path.join(ROOT, "remotion");
const REMOTION_BIN = path.join(REMOTION_DIR, "node_modules", ".bin", "remotion");
const ENTRY = "src/index.ts";

async function remotion(args) {
  log(`  remotion ${args.join(" ")}`);
  const { code, out, err } = await run(REMOTION_BIN, args, { cwd: REMOTION_DIR });
  if (code !== 0) throw new Error(`remotion 失败 (exit ${code})\n${(err || out).slice(-1200)}`);
  return out;
}

async function main() {
  const flags = parseArgs();
  const runDir = path.resolve(flags._[0] || die("用法: node scripts/render.mjs <runDir> [--draft] [--concurrency N] [--only film|cover]"));
  if (!(await exists(REMOTION_BIN))) die(`未找到 Remotion CLI：先在 ${REMOTION_DIR} 跑 npm install`);
  const only = flags.only;
  const draft = !!flags.draft;

  // ---- Background sample (for the bg-design verify gate) ----
  if (flags.bg) {
    const sbPath = path.join(runDir, "storyboard.json");
    if (!(await exists(sbPath))) die("缺少 storyboard.json（先 make-storyboard.mjs）");
    const sb = await readJSON(sbPath);
    const sample = sb.segments?.[0]?.text || sb.meta?.title || "文字会跳舞";
    const bgProps = path.join(runDir, "bg.props.json");
    await writeJSON(bgProps, { meta: sb.meta, sampleText: sample });
    const outFile = path.join(runDir, "bg-sample.mp4");
    log(`→ 渲染背景样片（背景风格审核用）→ ${outFile}`);
    await remotion(["render", ENTRY, "BgSample", outFile,
      `--props=${bgProps}`, `--public-dir=${runDir}`, "--log=error", "--overwrite", "--hardware-acceleration=if-possible"]);
    log(`✓ 背景样片完成: ${outFile}`);
    return;
  }

  // ---- Film (video) ----
  if (only !== "cover") {
    const filmProps = path.join(runDir, "film.props.json");
    if (!(await exists(filmProps))) die("缺少 film.props.json（先跑 build.mjs）");
    const preview = flags.preview != null && flags.preview !== false;
    const outFile = path.join(runDir, preview ? "video-preview.mp4" : "video.mp4");
    const args = ["render", ENTRY, "Film", outFile,
      `--props=${filmProps}`, `--public-dir=${runDir}`, "--log=error", "--overwrite"];
    if (flags.concurrency) args.push(`--concurrency=${Number(flags.concurrency)}`);
    if (preview) {
      const n = Number(flags.preview) > 1 ? Number(flags.preview) : 360; // ~12s @30fps
      args.push(`--frames=0-${n}`);
    }
    if (draft) args.push("--scale=0.5", "--crf=28");
    else args.push("--hardware-acceleration=if-possible"); // VideoToolbox H.264, falls back to libx264
    log(`→ 渲染${preview ? "预览(前段)" : "视频"} ${draft ? "(草稿)" : "(高清)"} → ${outFile}`);
    await remotion(args);
    log(`✓ ${preview ? "预览" : "视频"}完成: ${outFile}`);
  }

  // ---- Cover (still PNG) ----
  if (only !== "film") {
    const coverProps = path.join(runDir, "cover.props.json");
    if (await exists(coverProps)) {
      const outPng = path.join(runDir, "cover-douyin.png");
      log(`→ 渲染抖音竖版封面(9:16) → ${outPng}`);
      await remotion(["still", ENTRY, "Cover", outPng,
        `--props=${coverProps}`, `--public-dir=${runDir}`, "--log=error", "--overwrite"]);
      log(`✓ 抖音封面完成: ${outPng}`);
    } else if (only === "cover") {
      die("缺少 cover.props.json（先跑 build.mjs）");
    }
    // YouTube 16:9 封面
    const ytProps = path.join(runDir, "cover-yt.props.json");
    if (await exists(ytProps)) {
      const outYT = path.join(runDir, "cover-youtube.png");
      log(`→ 渲染 YouTube 封面(16:9) → ${outYT}`);
      await remotion(["still", ENTRY, "Cover", outYT,
        `--props=${ytProps}`, `--public-dir=${runDir}`, "--log=error", "--overwrite"]);
      log(`✓ YouTube封面完成: ${outYT}`);
    }
  }
}

main().catch((e) => die(e.message));
