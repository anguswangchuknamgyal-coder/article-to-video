// Background.tsx — bespoke per-article backdrop, rendered from a resolved Theme: an animated
// (drifting) gradient + subtle ambient (Effects) + optional decorative moving shapes + vignette.
// Persistent across the film so it never restarts per segment. Also reused (static) by the Cover.

import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Effects } from "./Effects";
import { mulberry32 } from "./prng";
import type { Theme } from "./theme";

// The base gradient is ALWAYS in motion (never a still image): the light source drifts and the
// radial field "breathes" (size pulses), so even a bare theme reads as a living, moving backdrop.
function gradientCss(theme: Theme, frame: number) {
  const stops = theme.colors.join(", ");
  if (theme.gtype === "linear") {
    // sweep the angle so the light band keeps travelling across the frame
    const a = theme.angle + Math.sin(frame * 0.006) * 16;
    return `linear-gradient(${a.toFixed(2)}deg, ${stops})`;
  }
  const cx = 50 + Math.sin(frame * 0.0075) * 13;
  const cy = 36 + Math.cos(frame * 0.006) * 10;
  const rw = 120 + Math.sin(frame * 0.005) * 16;   // breathing radius (x)
  const rh = 95 + Math.cos(frame * 0.0045) * 13;   // breathing radius (y)
  return `radial-gradient(${rw.toFixed(1)}% ${rh.toFixed(1)}% at ${cx.toFixed(2)}% ${cy.toFixed(2)}%, ${stops})`;
}

const Shapes: React.FC<{ theme: Theme; frame: number; width: number; height: number }> = ({ theme, frame, width, height }) => {
  const kind = theme.shapes;
  const items = useMemo(() => {
    const r = mulberry32(91237);
    return Array.from({ length: 5 }, () => ({ x: r(), y: r(), s: r(), ph: r() * Math.PI * 2, c: r() > 0.5 }));
  }, []);
  if (!kind || kind === "none") return null;

  if (kind === "orbs" || kind === "blobs") {
    const big = kind === "blobs";
    return (
      <AbsoluteFill style={{ mixBlendMode: "screen", opacity: 0.55, pointerEvents: "none" }}>
        {items.map((o, i) => {
          const r = (big ? 260 : 150) + o.s * (big ? 220 : 120);
          // wider, faster orbital drift so the lights are clearly moving
          const x = (o.x * 0.9 + 0.05) * width + Math.sin(frame * 0.009 + o.ph) * 72;
          const y = (o.y * 0.9 + 0.05) * height + Math.cos(frame * 0.0075 + o.ph) * 56;
          const pulse = 1 + (big ? 0.12 : 0.08) * Math.sin(frame * 0.03 + o.ph);
          const col = o.c ? theme.accent : theme.accent2;
          return <div key={i} style={{
            position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%",
            background: `radial-gradient(circle, ${col}33 0%, transparent 70%)`, transform: `scale(${pulse.toFixed(3)})`,
          }} />;
        })}
      </AbsoluteFill>
    );
  }

  if (kind === "rings") {
    return (
      <AbsoluteFill style={{ opacity: 0.2, pointerEvents: "none" }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
          {[0, 1, 2, 3, 4].map((i) => {
            // each ring breathes and its centre slowly orbits → visible, living concentric motion
            const rr = 170 + i * 165 + Math.sin(frame * 0.022 + i * 0.9) * 38;
            const cx = width * 0.5 + Math.sin(frame * 0.007 + i * 1.3) * 26;
            const cy = height * 0.42 + Math.cos(frame * 0.006 + i * 1.1) * 20;
            const op = 0.55 + 0.45 * Math.sin(frame * 0.03 + i);
            return <circle key={i} cx={cx.toFixed(1)} cy={cy.toFixed(1)} r={Math.max(10, rr).toFixed(1)} fill="none" stroke={theme.accent} strokeWidth={2} opacity={op.toFixed(2)} />;
          })}
        </svg>
      </AbsoluteFill>
    );
  }

  if (kind === "horizon") {
    // synthwave/retro perspective grid converging to a horizon + a slit "sun"
    const hY = height * 0.66;
    const vx = width / 2;
    const cols = 12;
    const sunR = Math.min(width, height) * 0.17;
    const sunCY = hY - sunR * 0.65 + Math.sin(frame * 0.03) * 5;   // sun gently bobs
    const dark = theme.colors[theme.colors.length - 1] || "#000000";
    const vlines = Array.from({ length: cols + 1 }, (_, i) => {
      const bx = (i / cols) * width;
      return <line key={"v" + i} x1={vx} y1={hY} x2={bx} y2={height} stroke={theme.accent} strokeWidth={1.4} />;
    });
    const hlines: React.ReactNode[] = [];
    let y = hY, gap = 7;
    for (let k = 0; y < height && k < 40; k++) { y += gap; gap *= 1.34; hlines.push(<line key={"h" + k} x1={0} y1={y.toFixed(1)} x2={width} y2={y.toFixed(1)} stroke={theme.accent} strokeWidth={1.2} />); }
    const scroll = (frame * 0.9) % 16;   // horizontal grid streams toward the viewer (outrun)
    return (
      <AbsoluteFill style={{ opacity: 0.55, pointerEvents: "none" }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
          <defs>
            <radialGradient id="synthsun" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor={theme.accent2} stopOpacity="0.95" />
              <stop offset="100%" stopColor={theme.accent} stopOpacity="0.5" />
            </radialGradient>
          </defs>
          <circle cx={vx} cy={sunCY.toFixed(1)} r={sunR.toFixed(1)} fill="url(#synthsun)" />
          {[0, 1, 2, 3, 4].map((i) => <rect key={"b" + i} x={vx - sunR} y={(sunCY + sunR * 0.32 + i * sunR * 0.16).toFixed(1)} width={sunR * 2} height={(sunR * 0.07).toFixed(1)} fill={dark} />)}
          <g opacity={0.5} style={{ mixBlendMode: "screen" }}>{vlines}<g transform={`translate(0 ${scroll.toFixed(1)})`}>{hlines}</g></g>
        </svg>
      </AbsoluteFill>
    );
  }

  if (kind === "beams") {
    // Art-Deco / luxury radial sunburst, rotating
    const rot = ((frame * 0.16) % 360).toFixed(2);
    return (
      <AbsoluteFill style={{ opacity: 0.14, mixBlendMode: "screen", pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: "-40%", background: `repeating-conic-gradient(from ${rot}deg at 50% 42%, ${theme.accent} 0deg, ${theme.accent}00 4deg, ${theme.accent}00 11deg)` }} />
      </AbsoluteFill>
    );
  }

  if (kind !== "grid") return null;
  // grid — scrolls diagonally so it's clearly drifting
  const off = (frame * 0.7) % 80;
  const offy = (frame * 0.5) % 80;
  return <AbsoluteFill style={{
    opacity: 0.13, pointerEvents: "none",
    backgroundImage: `linear-gradient(${theme.accent}55 1px, transparent 1px), linear-gradient(90deg, ${theme.accent}55 1px, transparent 1px)`,
    backgroundSize: "80px 80px", backgroundPosition: `${off}px ${offy}px`,
  }} />;
};

export const Background: React.FC<{ theme: Theme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const fx = { seed: 7777, frame, width, height, durationFrames: 999999, theme };
  return (
    <AbsoluteFill style={{ background: gradientCss(theme, frame) }}>
      <Shapes theme={theme} frame={frame} width={width} height={height} />
      <AbsoluteFill style={{ opacity: theme.ambientOpacity }}>
        <Effects effects={theme.ambient} group="back" {...fx} />
        <Effects effects={theme.ambient} group="front" {...fx} />
      </AbsoluteFill>
      <AbsoluteFill style={{ boxShadow: "inset 0 0 360px rgba(0,0,0,0.6)", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};
