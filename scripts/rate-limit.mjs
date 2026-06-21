// rate-limit.mjs — adaptive AIMD concurrency limiter shared across all TTS calls.
// Additive increase on success streaks, multiplicative decrease + cooldown on rate-limit hits.
import { sleep } from "./util.mjs";

export function createAdaptiveLimiter({
  start = 3, min = 1, max = 6, probeEvery = 8, cooldownMs = 12000, minGapMs = 120,
} = {}) {
  let limit = start, active = 0, okStreak = 0, pauseUntil = 0, lastStart = 0, timer = null;
  const queue = [];

  function schedulePump(delay) {
    if (timer) return;
    timer = setTimeout(() => { timer = null; pump(); }, Math.max(0, delay));
  }
  function pump() {
    while (active < limit && queue.length) {
      const now = Date.now();
      if (now < pauseUntil) return schedulePump(pauseUntil - now + 5);
      if (minGapMs && now - lastStart < minGapMs) return schedulePump(minGapMs - (now - lastStart) + 2);
      const job = queue.shift();
      active++; lastStart = Date.now();
      job();
    }
  }
  function penalize() {
    okStreak = 0;
    limit = Math.max(min, Math.floor(limit / 2));
    pauseUntil = Date.now() + cooldownMs;
  }
  function onSettle() {
    active--; okStreak++;
    if (okStreak >= probeEvery && limit < max) { limit++; okStreak = 0; }
    pump();
  }
  function schedule(thunk) {
    return new Promise((res, rej) => {
      queue.push(() => {
        Promise.resolve().then(thunk)
          .then((v) => { onSettle(); res(v); })
          .catch((e) => { onSettle(); rej(e); });
      });
      pump();
    });
  }
  return { schedule, penalize, stats: () => ({ limit, active, queued: queue.length }) };
}
