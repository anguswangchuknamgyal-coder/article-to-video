#!/usr/bin/env node
// minimax.mjs — MiniMax (海螺 / minimaxi.com) client: voice file upload, voice cloning, T2A v2 synthesis.
// Standalone, zero external deps (Node 18+ globals). Auth = Authorization: Bearer <KEY> + GroupId query param.
// This skill calls MiniMax directly; it does not depend on any other skill.

import { readFile, writeFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename } from "node:path";

// Robust CLI-entry check (non-ASCII paths break the naive import.meta.url comparison).
function isMain() {
  try { return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); }
  catch { return false; }
}

const BASE_URL = (process.env.MINIMAX_BASE_URL || "https://api.minimaxi.com/v1").replace(/\/$/, "");
const API_KEY = process.env.MINIMAX_API_KEY || "";
const GROUP_ID = process.env.MINIMAX_GROUP_ID || "";

function requireCreds() {
  if (!API_KEY || !GROUP_ID) {
    throw new Error("缺少凭证：请设置 MINIMAX_API_KEY 与 MINIMAX_GROUP_ID（海螺控制台→账户管理）。");
  }
}

function url(path) {
  const u = new URL(`${BASE_URL}/${path}`);
  if (GROUP_ID) u.searchParams.set("GroupId", GROUP_ID); // MiniMax expects GroupId in the query string
  return u.toString();
}

const authHeader = () => ({ Authorization: `Bearer ${API_KEY}` });

// Every MiniMax response wraps a base_resp; status_code 0 = success.
function checkBaseResp(json, ctx) {
  const br = json?.base_resp;
  if (br && br.status_code !== 0) {
    throw new Error(`MiniMax ${ctx} 失败 [${br.status_code}]: ${br.status_msg}`);
  }
  return json;
}

// HTTP-layer failures (429/5xx/auth) often carry no base_resp — read text first so the real
// status code is preserved for the retry layer instead of a cryptic JSON SyntaxError.
async function parseResponse(res, ctx) {
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`MiniMax ${ctx} HTTP ${res.status}: ${raw.slice(0, 300) || "(空响应)"}`);
  }
  let json;
  try { json = JSON.parse(raw); }
  catch { throw new Error(`MiniMax ${ctx} 非 JSON 响应 (HTTP ${res.status}): ${raw.slice(0, 300)}`); }
  return checkBaseResp(json, ctx);
}

export async function uploadVoiceFile(filePath, purpose = "voice_clone") {
  requireCreds();
  const buf = await readFile(filePath);
  const form = new FormData();
  form.set("purpose", purpose);
  form.set("file", new Blob([buf]), basename(filePath));
  // Do NOT set Content-Type — fetch derives the multipart boundary from FormData.
  const res = await fetch(url("files/upload"), { method: "POST", headers: authHeader(), body: form });
  const json = await parseResponse(res, "文件上传");
  const fileId = json?.file?.file_id ?? json?.file_id;
  if (!fileId) throw new Error(`未拿到 file_id，响应：${JSON.stringify(json).slice(0, 400)}`);
  return fileId;
}

export async function cloneVoice({ fileId, voiceId, model = "speech-02-hd", text }) {
  requireCreds();
  if (!fileId || !voiceId) throw new Error("cloneVoice: fileId 与 voiceId 必填");
  const body = { file_id: fileId, voice_id: voiceId };
  if (model) body.model = model;
  if (text) body.text = text; // optional preview synthesis (may incur a small first-use fee)
  const res = await fetch(url("voice_clone"), {
    method: "POST",
    headers: { ...authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return parseResponse(res, "声音克隆");
}

export async function synthesize({
  text, voiceId, outPath,
  model = "speech-02-hd",
  speed = 1.0, vol = 1.0, pitch = 0, emotion,
  format = "mp3", sampleRate = 32000, bitrate = 128000, channel = 1,
}) {
  requireCreds();
  if (!text) throw new Error("synthesize: text 为空");
  if (!voiceId) throw new Error("synthesize: voiceId 为空");
  const voice_setting = { voice_id: voiceId, speed, vol, pitch };
  if (emotion) voice_setting.emotion = emotion;
  const body = {
    model, text, stream: false, voice_setting,
    audio_setting: { sample_rate: sampleRate, bitrate, format, channel },
  };
  const res = await fetch(url("t2a_v2"), {
    method: "POST",
    headers: { ...authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await parseResponse(res, "语音合成");
  const hex = json?.data?.audio;
  if (!hex) throw new Error(`未拿到音频数据，响应：${JSON.stringify(json).slice(0, 400)}`);
  const audio = Buffer.from(hex, "hex"); // T2A v2 returns audio bytes as a hex string
  if (outPath) await writeFile(outPath, audio);
  return { outPath, bytes: audio.length, extraInfo: json.extra_info ?? null };
}

export async function generateImage({
  prompt, outPath, aspectRatio = "16:9", model = "image-01", promptOptimizer = true,
}) {
  requireCreds();
  if (!prompt) throw new Error("generateImage: prompt 为空");
  const body = {
    model, prompt, aspect_ratio: aspectRatio,
    response_format: "base64", n: 1, prompt_optimizer: promptOptimizer,
  };
  const res = await fetch(url("image_generation"), {
    method: "POST",
    headers: { ...authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await parseResponse(res, "文生图");
  const b64 = json?.data?.image_base64?.[0];
  const imgUrl = json?.data?.image_urls?.[0];
  let buf;
  if (b64) buf = Buffer.from(b64, "base64");
  else if (imgUrl) buf = Buffer.from(await (await fetch(imgUrl)).arrayBuffer());
  else throw new Error(`未拿到图片数据，响应：${JSON.stringify(json).slice(0, 300)}`);
  if (outPath) await writeFile(outPath, buf);
  return { outPath, bytes: buf.length };
}

// ---------------- CLI (manual verification) ----------------
function parseArgs(rest) {
  const args = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith("--")) args[key] = true;
    else { args[key] = next; i++; }
  }
  return args;
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const a = parseArgs(rest);
  if (cmd === "tts") {
    const r = await synthesize({
      text: a.text, voiceId: a.voice, outPath: a.out || "out.mp3",
      model: a.model, speed: a.speed ? Number(a.speed) : undefined,
      emotion: a.emotion, format: a.format,
      sampleRate: a.sampleRate ? Number(a.sampleRate) : undefined,
    });
    console.log(`✓ 合成完成 → ${r.outPath} (${r.bytes} bytes)`);
  } else if (cmd === "upload") {
    console.log(`✓ file_id = ${await uploadVoiceFile(a.file)}`);
  } else if (cmd === "clone") {
    const r = await cloneVoice({ fileId: a["file-id"], voiceId: a.voice, text: a.text });
    console.log(`✓ 克隆完成: ${JSON.stringify(r.base_resp ?? r)}`);
  } else {
    console.log(`用法:
  node minimax.mjs tts    --text "文本" --voice <voice_id> [--out out.mp3] [--model speech-02-hd] [--emotion happy] [--speed 1.0]
  node minimax.mjs upload --file <参考音频路径>
  node minimax.mjs clone  --file-id <file_id> --voice <自定义voice_id> [--text 预览文本]

需要环境变量：MINIMAX_API_KEY、MINIMAX_GROUP_ID（可选 MINIMAX_BASE_URL）。`);
  }
}

if (isMain()) {
  main().catch((e) => { console.error("✗", e.message); process.exit(1); });
}
