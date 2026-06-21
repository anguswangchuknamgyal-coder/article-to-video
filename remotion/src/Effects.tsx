// Effects.tsx — ambient code-driven overlay layers (particles / light / grain / vignette).
// Every layer is a PURE FUNCTION of (seed, frame): static per-particle attributes are drawn
// once via useMemo keyed on the seed; motion is computed from the frame only. No Math.random
// at render time (multi-threaded out-of-order render would flicker). No full-screen blur
// (hangs headless Chrome) — soft light is done with radial gradients; grain is a tiny tile.

import React, { useMemo } from "react";
import { AbsoluteFill, interpolate } from "remotion";
import type { CSSProperties } from "react";
import { rand, mulberry32 } from "./prng";
import type { Theme } from "./theme";

export type EffectGroup = "back" | "front";

type Ctx = {
  seed: number;
  frame: number;
  width: number;
  height: number;
  durationFrames: number;
  theme: Theme;
};

// ---- color helpers ----
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

const wrap = (v: number) => v - Math.floor(v); // -> [0,1)
const f2 = (n: number) => Number(n.toFixed(2));

// =================== PARTICLES ===================
const PARTICLE_KINDS = new Set(["dust", "snow", "rain", "embers", "fireflies", "bokeh", "petals", "sparkle", "stars"]);
const BASE_COUNT: Record<string, number> = {
  dust: 40, snow: 60, rain: 50, embers: 30, fireflies: 18, bokeh: 12, petals: 24, sparkle: 24, stars: 80,
};

type P = { rx: number; ry: number; size: number; phase: number };

const Particles: React.FC<Ctx & { kind: string; count: number; legibility: boolean }> = ({
  kind, count, seed, frame, width, height, theme, legibility,
}) => {
  const parts = useMemo<P[]>(() => {
    const r = mulberry32((seed ^ kind.length * 2654435761) >>> 0);
    return Array.from({ length: count }, () => ({
      rx: r(), ry: r(), size: r(), phase: r() * Math.PI * 2,
    }));
  }, [seed, kind, count]);

  const t = frame;
  const gid = `rg-${kind}-${seed}`;
  const warm = "#ffb060";

  const node = (p: P, i: number) => {
    let x = p.rx, y = p.ry, r = 2, op = 0.5, fill = "#ffffff", extra: React.ReactNode = null;
    let rot = 0;
    switch (kind) {
      case "dust":
        y = wrap(p.ry - t * (0.00011 * (0.6 + p.size)));
        x = p.rx + Math.sin(t * 0.016 + p.phase) * 0.022;
        r = 1 + p.size * 1.8; op = 0.3 * (0.6 + 0.4 * Math.sin(t * 0.035 + p.phase)); break;
      case "snow":
        y = wrap(p.ry + t * (0.00018 * (0.5 + p.size)));
        x = p.rx + Math.sin(t * 0.01 + p.phase) * 0.03;
        r = 2 + p.size * 3; op = 0.7; break;
      case "rain": {
        y = wrap(p.ry + t * (0.0009 * (0.6 + p.size)));
        x = p.rx + 0.02; r = 0; op = 0.32;
        const h = 14 + p.size * 22;
        return <rect key={i} x={f2(x * width)} y={f2(y * height)} width={1.6} height={f2(h)}
          fill="#cfe6ff" opacity={f2(op)} />;
      }
      case "embers":
        y = wrap(p.ry - t * (0.00022 * (0.5 + p.size)));
        x = p.rx + Math.sin(t * 0.02 + p.phase) * 0.02;
        r = 1.5 + p.size * 2; op = 0.5 * (0.5 + 0.5 * Math.sin(t * 0.15 + p.phase)); fill = warm; break;
      case "fireflies":
        x = p.rx + Math.sin(t * 0.006 + p.phase) * 0.06;
        y = p.ry + Math.cos(t * 0.005 + p.phase * 1.3) * 0.05;
        r = 2 + p.size * 3; op = 0.5 * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.04 + p.phase)));
        return <circle key={i} cx={f2(x * width)} cy={f2(y * height)} r={f2(r * 2.6)}
          fill={`url(#${gid})`} style={{ color: theme.accent }} opacity={f2(op)} />;
      case "bokeh":
        x = p.rx + Math.sin(t * 0.003 + p.phase) * 0.04;
        y = p.ry + Math.cos(t * 0.0025 + p.phase) * 0.03;
        r = 40 + p.size * 90; op = 0.12;
        return <circle key={i} cx={f2(x * width)} cy={f2(y * height)} r={f2(r)}
          fill={`url(#${gid})`} style={{ color: p.size > 0.5 ? theme.accent : "#ffffff" }} opacity={f2(op)} />;
      case "petals": {
        y = wrap(p.ry + t * (0.00016 * (0.5 + p.size)));
        x = p.rx + Math.sin(t * 0.012 + p.phase) * 0.05;
        rot = t * (0.6 + p.size) + (p.phase * 57);
        const s = 6 + p.size * 10; const px = f2(x * width), py = f2(y * height);
        return <rect key={i} x={px} y={py} width={s} height={s * 0.6} rx={s * 0.3}
          fill={rgba(theme.accent2, 0.65)} opacity={0.7}
          transform={`rotate(${f2(rot)} ${px} ${py})`} />;
      }
      case "stars": {
        // static twinkling starfield, biased to the upper sky; tiny crisp points
        x = p.rx; y = p.ry * 0.82;
        const tw = 0.18 + 0.72 * Math.pow(Math.abs(Math.sin(t * 0.04 + p.phase * 6)), 2);
        r = 0.6 + p.size * 1.7; op = tw; fill = p.size > 0.84 ? theme.accent : "#ffffff";
        break;
      }
      case "sparkle": {
        x = p.rx; y = p.ry;
        op = Math.pow(Math.max(0, Math.sin(t * 0.06 + p.phase * 6)), 3);
        const s = 4 + p.size * 5; const cx = x * width, cy = y * height;
        const path = `M${cx} ${cy - s}L${cx + s * 0.25} ${cy - s * 0.25} ${cx + s} ${cy} ${cx + s * 0.25} ${cy + s * 0.25} ${cx} ${cy + s} ${cx - s * 0.25} ${cy + s * 0.25} ${cx - s} ${cy} ${cx - s * 0.25} ${cy - s * 0.25}Z`;
        return <path key={i} d={path} fill={theme.accent} opacity={f2(op)} />;
      }
    }
    // default round dot path (dust/snow/embers)
    if (legibility && y > 0.7) op *= interpolate(y, [0.7, 1], [1, 0.25]);
    return <circle key={i} cx={f2(x * width)} cy={f2(y * height)} r={f2(r)} fill={fill} opacity={f2(Math.max(0, op))} />;
  };

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <radialGradient id={gid}>
            <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform={kind === "rain" ? `skewX(-8)` : undefined}>
          {parts.map(node)}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

// =================== LIGHT / TEXTURE ===================
const layer = (style: CSSProperties): CSSProperties => ({ pointerEvents: "none", overflow: "hidden", ...style });

const Glow: React.FC<Ctx> = ({ frame, theme, seed }) => {
  const r = mulberry32(seed);
  const px = 18 + r() * 64, py = 14 + r() * 40;
  const op = 0.22 + 0.14 * Math.sin(frame * 0.03);
  return <AbsoluteFill style={layer({
    background: `radial-gradient(60% 55% at ${f2(px)}% ${f2(py)}%, ${rgba(theme.accent, 0.55)} 0%, transparent 65%)`,
    mixBlendMode: "screen", opacity: f2(op),
  })} />;
};

const Godrays: React.FC<Ctx> = ({ frame }) => {
  const op = 0.18 + 0.1 * Math.sin(frame * 0.025);
  const tx = Math.sin(frame * 0.01) * 4;
  return (
    <AbsoluteFill style={layer({ mixBlendMode: "screen", opacity: f2(op) })}>
      <div style={{
        position: "absolute", inset: "-40%",
        transform: `rotate(-20deg) translateX(${f2(tx)}%)`,
        background: "repeating-linear-gradient(100deg, rgba(255,255,255,0) 0 26px, rgba(255,255,255,0.07) 26px 30px, rgba(255,255,255,0) 30px 70px)",
      }} />
    </AbsoluteFill>
  );
};

const Colorsweep: React.FC<Ctx> = ({ frame, theme }) => {
  const x = interpolate(wrap(frame * 0.0016), [0, 1], [-40, 140]);
  return (
    <AbsoluteFill style={layer({ mixBlendMode: "plus-lighter", opacity: 0.5 })}>
      <div style={{
        position: "absolute", top: "-20%", height: "140%", width: "26%", left: `${f2(x)}%`,
        transform: "skewX(-14deg)",
        background: `linear-gradient(90deg, transparent, ${rgba(theme.accent, 0.35)}, rgba(255,255,255,0.28), transparent)`,
      }} />
    </AbsoluteFill>
  );
};

// Aurora — soft diagonal light curtains (Northern-lights / synthwave sky). Pure gradient strips
// (no blur): each band fades top→bottom and slowly drifts; colored by theme.accent / accent2.
const Aurora: React.FC<Ctx> = ({ frame, theme }) => {
  const t = frame;
  const band = (color: string, baseTop: number, speed: number, phase: number, h: number): CSSProperties => ({
    position: "absolute", left: "-20%", width: "140%", height: `${h}%`,
    top: `${f2(baseTop + Math.sin(t * speed + phase) * 5)}%`,
    transform: `rotate(${(-13 + Math.sin(t * speed * 0.8 + phase) * 5).toFixed(2)}deg)`,
    background: `linear-gradient(180deg, transparent, ${rgba(color, 0.55)}, transparent)`,
  });
  return (
    <AbsoluteFill style={layer({ mixBlendMode: "screen", opacity: 0.5 })}>
      <div style={band(theme.accent, 6, 0.012, 0, 24)} />
      <div style={band(theme.accent2, 20, 0.009, 2.1, 30)} />
      <div style={band(theme.accent, 0, 0.015, 4.2, 18)} />
    </AbsoluteFill>
  );
};

// Scanlines — subtle CRT/retro horizontal lines, slowly scrolling (cyberpunk / synthwave / matrix).
const Scanlines: React.FC<Ctx> = ({ frame }) => {
  const off = f2((frame * 0.4) % 4);
  return <AbsoluteFill style={layer({
    backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.22) 3px, rgba(0,0,0,0) 4px)",
    backgroundPosition: `0px ${off}px`, opacity: 0.5, mixBlendMode: "multiply",
  })} />;
};

// 160x160 turbulence tile baked as a data URI; only the tiny tile rasterizes (cheap).
const GRAIN_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>`
  );
const Grain: React.FC<Ctx> = ({ frame }) => {
  const step = Math.floor(frame / 2) % 4;
  return <AbsoluteFill style={layer({
    backgroundImage: `url("${GRAIN_URI}")`, backgroundRepeat: "repeat", backgroundSize: "160px 160px",
    backgroundPosition: `${step * 37}px ${step * 53}px`,
    opacity: 0.07, mixBlendMode: "soft-light",
  })} />;
};

const VignettePulse: React.FC<Ctx> = ({ frame }) => {
  const k = 0.35 + 0.12 * (0.5 + 0.5 * Math.sin(frame * 0.04));
  return <AbsoluteFill style={layer({ boxShadow: `inset 0 0 ${f2(280 + 80 * Math.sin(frame * 0.04))}px rgba(0,0,0,${f2(k)})` })} />;
};

// =================== REGISTRY ===================
type Entry = { group: EffectGroup; order: number; Comp: React.FC<Ctx> | "particle" };
const REGISTRY: Record<string, Entry> = {
  // back (read as scene, under scrim so captions keep contrast)
  stars:          { group: "back",  order: 0, Comp: "particle" },
  godrays:        { group: "back",  order: 1, Comp: Godrays },
  aurora:         { group: "back",  order: 2, Comp: Aurora },
  glow:           { group: "back",  order: 2, Comp: Glow },
  bokeh:          { group: "back",  order: 3, Comp: "particle" },
  scanlines:      { group: "back",  order: 7, Comp: Scanlines },
  // front (read as "in front of camera")
  "vignette-pulse": { group: "front", order: 0, Comp: VignettePulse },
  colorsweep:     { group: "front", order: 1, Comp: Colorsweep },
  dust:           { group: "front", order: 2, Comp: "particle" },
  snow:           { group: "front", order: 3, Comp: "particle" },
  rain:           { group: "front", order: 3, Comp: "particle" },
  petals:         { group: "front", order: 3, Comp: "particle" },
  embers:         { group: "front", order: 4, Comp: "particle" },
  fireflies:      { group: "front", order: 4, Comp: "particle" },
  sparkle:        { group: "front", order: 5, Comp: "particle" },
  grain:          { group: "front", order: 9, Comp: Grain },
};

const GLOBAL_PARTICLE_CAP = 120;

export const Effects: React.FC<{ effects: string[]; group: EffectGroup } & Ctx> = ({ effects, group, ...ctx }) => {
  // resolve + dedupe + keep only this group's known effects, sorted by render order
  const seen = new Set<string>();
  const items = (effects || [])
    .filter((e) => REGISTRY[e] && REGISTRY[e].group === group && !seen.has(e) && (seen.add(e), true))
    .sort((a, b) => REGISTRY[a].order - REGISTRY[b].order);

  // clamp total particles in this instance
  const particleNames = items.filter((e) => REGISTRY[e].Comp === "particle");
  const requested = particleNames.reduce((s, e) => s + (BASE_COUNT[e] || 0), 0);
  const scale = requested > GLOBAL_PARTICLE_CAP ? GLOBAL_PARTICLE_CAP / requested : 1;

  return (
    <>
      {items.map((name, i) => {
        const e = REGISTRY[name];
        const z = 1 + e.order;
        if (e.Comp === "particle") {
          const count = Math.max(1, Math.round((BASE_COUNT[name] || 10) * scale));
          return (
            <div key={name} style={{ position: "absolute", inset: 0, zIndex: z,
              mixBlendMode: (name === "embers" || name === "fireflies" || name === "sparkle") ? "screen" : "normal" }}>
              <Particles {...ctx} kind={name} count={count} legibility={group === "front"} />
            </div>
          );
        }
        const Comp = e.Comp as React.FC<Ctx>;
        return <div key={name} style={{ position: "absolute", inset: 0, zIndex: z }}><Comp {...ctx} /></div>;
      })}
    </>
  );
};
