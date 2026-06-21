// util.mjs — shared helpers for the article→video skill (standalone, no external skill deps)
import { spawn } from 'node:child_process';
import { promises as fs, realpathSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

// fileURLToPath (NOT new URL(...).pathname) so non-ASCII dirs (e.g. 中文目录) don't get percent-encoded.
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Robust "is this module the CLI entrypoint" check. The naive
// `import.meta.url === \`file://${process.argv[1]}\`` is ALWAYS false under non-ASCII
// paths (import.meta.url percent-encodes them; argv[1] does not). Compare realpaths instead.
export function isMain(metaUrl) {
  try {
    return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(metaUrl));
  } catch { return false; }
}
export const WORK = path.join(ROOT, 'work');
export const REMOTION = path.join(ROOT, 'remotion');
export const PUBLIC = path.join(REMOTION, 'public');

export function log(...a) { console.error('[a2v]', ...a); }
export function die(msg, code = 1) { console.error('[a2v] ERROR:', msg); process.exit(code); }

export async function ensureDir(p) { await fs.mkdir(p, { recursive: true }); return p; }
export async function readText(p) { return fs.readFile(p, 'utf8'); }
export async function writeText(p, s) { await ensureDir(path.dirname(p)); await fs.writeFile(p, s); return p; }
export async function readJSON(p) { return JSON.parse(await fs.readFile(p, 'utf8')); }
export async function writeJSON(p, obj) { await writeText(p, JSON.stringify(obj, null, 2)); return p; }
export async function exists(p) { try { await fs.access(p); return true; } catch { return false; } }
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Run a command, capture stdout/stderr. opts: {cwd, env, login(zsh -l), timeoutMs, input}
export function run(cmd, args = [], opts = {}) {
  return new Promise((resolve) => {
    const { cwd, env, login = false, timeoutMs = 0, input } = opts;
    // Default stdin to /dev/null ('ignore') so children like `codex exec` don't block
    // waiting on an open empty stdin pipe ("Reading additional input from stdin...").
    const stdio = [input != null ? 'pipe' : 'ignore', 'pipe', 'pipe'];
    let child;
    if (login) {
      // Run inside a login zsh so PATH / codex login / env mirror the user's terminal.
      child = spawn('zsh', ['-lc', 'exec "$@"', '_', cmd, ...args], { cwd, env: { ...process.env, ...env }, stdio });
    } else {
      child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio });
    }
    let out = '', err = '';
    let timer = null;
    if (timeoutMs > 0) timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, timeoutMs);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    if (input != null) { child.stdin.write(input); child.stdin.end(); }
    child.on('error', e => { if (timer) clearTimeout(timer); resolve({ code: -1, out, err: err + String(e) }); });
    child.on('close', code => { if (timer) clearTimeout(timer); resolve({ code, out, err }); });
  });
}

// Measure audio/video duration in seconds via ffprobe.
export async function probeDuration(file) {
  const { code, out } = await run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ]);
  if (code !== 0) return 0;
  const d = parseFloat(out.trim());
  return Number.isFinite(d) ? d : 0;
}

// Simple retry with exponential backoff. fn must throw on failure.
export async function retry(fn, { tries = 4, baseMs = 1500, label = 'op' } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) {
      last = e;
      const wait = baseMs * Math.pow(2, i);
      log(`${label} failed (attempt ${i + 1}/${tries}): ${e.message || e}. retry in ${wait}ms`);
      await sleep(wait);
    }
  }
  throw last;
}

// Parse "--key value" / "--flag" CLI args into an object. Repeatable keys -> array.
export function parseArgs(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) { o[key] = true; }
      else {
        if (key in o) { o[key] = [].concat(o[key], next); }
        else o[key] = next;
        i++;
      }
    } else o._.push(a);
  }
  return o;
}

// Group consecutive phrase-beats into SENTENCES (a sentence ends at 。！？!?…). Narration is then
// synthesized as ONE continuous clip per sentence (smooth storytelling), with the short text-beats
// shown inside it. Returns arrays of the original beat objects, in order. tts.mjs + build.mjs share
// this so sentence ids (sent01, sent02, …) line up.
export function groupSentences(segments) {
  const out = [];
  let cur = [];
  for (const s of segments || []) {
    cur.push(s);
    if (/[。！？!?…]$/.test(String(s.text || '').trim())) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}

export { fs, path, os };
