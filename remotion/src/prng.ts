// prng.ts — deterministic randomness for effect layouts. Render is multi-threaded and
// out-of-order, so NEVER use Math.random()/Date in components. Seed from seg.id, draw
// static particle attributes ONCE (useMemo), then animate purely from useCurrentFrame().

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261 >>> 0; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Convenience: an independent seeded stream for index i (mixes seed with i).
export function rand(seed: number, i: number): () => number {
  return mulberry32((seed ^ Math.imul(i + 1, 2654435761)) >>> 0);
}
