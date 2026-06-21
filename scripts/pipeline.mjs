#!/usr/bin/env node
// pipeline.mjs — HARD-GATED runner (requirement #4: 每生成一个产物都要人工核验，确认后才继续).
// Assumes <runDir>/storyboard.json already exists (verbatim segments — see make-storyboard.mjs;
// Claude shows it to you for the text/segmentation gate before this).
//
//   node scripts/pipeline.mjs <runDir> [--fake] [--concurrency N]
//        [--bg-ok] [--voice-sample-ok] [--voice-ok] [--cover-ok] [--preview-ok]
//
// Flow & gates (each gate STOPS until you add the matching --*-ok flag):
//   bg样片 ──🔎核验背景── 语音样片(~10s) ──🔎核验样片── tts(全文配音) ──🔎核验配音── build → cover ──🔎核验封面── preview ──🔎核验画面── final

import { spawn } from "node:child_process";
import { parseArgs, exists, log, die, ROOT, path } from "./util.mjs";

const SCRIPTS = path.join(ROOT, "scripts");
function sh(script, args) {
  return new Promise((resolve) => {
    const c = spawn("node", [path.join(SCRIPTS, script), ...args], { cwd: ROOT, stdio: "inherit" });
    c.on("close", (code) => resolve(code));
  });
}
async function step(script, args) {
  const code = await sh(script, args);
  if (code !== 0) die(`stage "${script}" 失败 (exit ${code})。修复后重跑。`);
}

async function main() {
  const flags = parseArgs();
  const runDir = path.resolve(flags._[0] || die("用法: node scripts/pipeline.mjs <runDir> [--fake] [--concurrency N] [--voice-ok] [--cover-ok] [--preview-ok]"));
  if (!(await exists(path.join(runDir, "storyboard.json")))) die(`缺少 ${runDir}/storyboard.json（先 make-storyboard.mjs，并人工确认分镜文本）`);
  const conc = flags.concurrency ? ["--concurrency", String(flags.concurrency)] : [];

  // 0) 背景样片（每篇专属背景，需先由视觉设计专家在 storyboard.meta.background 设计好）
  log("\n━━━ 背景样片 (bg) ━━━");
  await step("render.mjs", [runDir, "--bg"]);
  if (!flags["bg-ok"]) {
    log(`\n🔎 人工核验点①：背景风格\n  请看 ${path.join(runDir, "bg-sample.mp4")}——这套专属背景(配色/氛围/动态)是否满意。`);
    log(`  不满意就让我重设计 meta.background 再跑；满意后加 --bg-ok 继续。`);
    return;
  }

  // 1a) 语音样片（约10s）—— 先确认音色，再合成全文（避免整篇白合成，约 10 分钟+API）
  log("\n━━━ 语音样片 (voice-sample ~10s) ━━━");
  await step("tts.mjs", [runDir, "--sample", "10", "--resume", ...(flags.fake ? ["--fake"] : []), ...conc]);
  if (!flags["voice-sample-ok"]) {
    log(`\n🔎 人工核验点②a：语音样片(约10秒)\n  请试听 ${path.join(runDir, "voice-sample.mp3")}——音色像不像、够不够平和。`);
    log(`  满意后加 --voice-sample-ok 继续合成全文；不满意就调 config/voice.json(speed/pitch/emotion) 再跑。`);
    return;
  }

  // 1b) 全文配音
  log("\n━━━ 配音 (tts 全文) ━━━");
  await step("tts.mjs", [runDir, "--resume", ...(flags.fake ? ["--fake"] : []), ...conc]);
  if (!flags["voice-ok"]) {
    log(`\n🔎 人工核验点②：配音(全文)\n  请试听 ${path.join(runDir, "audio")}/ 里的语音——整体音色/语气是否满意。`);
    log(`  满意后加 --voice-ok 继续（如：node scripts/pipeline.mjs ${flags._[0]} --bg-ok --voice-sample-ok --voice-ok）。`);
    return;
  }

  // 2) 合成时间轴 + 3) 封面
  log("\n━━━ 合成时间轴 (build) ━━━");
  await step("build.mjs", [runDir]);
  log("\n━━━ 封面 (cover) ━━━");
  await step("render.mjs", [runDir, "--only", "cover"]);
  if (!flags["cover-ok"]) {
    log(`\n🔎 人工核验点③：封面\n  请看 ${path.join(runDir, "cover-douyin.png")}（9:16，只放标题）。`);
    log(`  满意后再加 --cover-ok 继续。`);
    return;
  }

  // 4) 画面预览
  log("\n━━━ 画面预览 (preview，前段) ━━━");
  await step("render.mjs", [runDir, "--preview", ...conc]);
  if (!flags["preview-ok"]) {
    log(`\n🔎 人工核验点④：画面\n  请看 ${path.join(runDir, "video-preview.mp4")}——文字动效、节奏、音画是否满意。`);
    log(`  满意后再加 --preview-ok 出整片。`);
    return;
  }

  // 5) 整片
  log("\n━━━ 整片渲染 (final) ━━━");
  await step("render.mjs", [runDir, "--only", "film", ...conc]);
  log(`\n✅ 完成。成片：${path.join(runDir, "video.mp4")} ｜ 封面：${path.join(runDir, "cover-douyin.png")}`);
}

main().catch((e) => die(e.message));
