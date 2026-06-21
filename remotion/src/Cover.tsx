// Cover.tsx — text-design cover. Adapts to orientation from props.meta.width/height:
//   • portrait 1080×1920 → 抖音竖版封面
//   • landscape 1920×1080 → YouTube 16:9 封面
// Same bespoke background + kicker + title (accent words) + accent rule + hook + production date.

import React from "react";
import { AbsoluteFill, type CalculateMetadataFunction } from "remotion";
import type { CoverProps } from "./types";
import { resolveTheme } from "./theme";
import { Background } from "./Background";

export const Cover: React.FC<CoverProps> = ({ meta, cover }) => {
  const theme = resolveTheme(meta);
  const W = meta.width || 1080, H = meta.height || 1920;
  const landscape = W > H;
  const title = cover.title || "";
  const chars = [...title];
  const accent = new Set<number>();
  for (const w of (cover.accentWords || []).filter(Boolean)) {
    let from = 0;
    for (;;) { const i = title.indexOf(w, from); if (i < 0) break; for (let k = 0; k < w.length; k++) accent.add(i + k); from = i + w.length; }
  }
  // calm upright premium look; size ladder + spacing depend on orientation
  const len = chars.length;
  const fontSize = landscape
    ? (len <= 8 ? 212 : len <= 12 ? 186 : len <= 18 ? 154 : 126)
    : (len <= 8 ? 168 : len <= 14 ? 140 : len <= 20 ? 118 : 102);
  const trackEm = fontSize >= 130 ? -0.01 : 0;
  const titleMaxW = landscape ? Math.round(W * 0.9) : 1000;
  const pad = landscape ? "0 5%" : "0 7%";
  const kickerSize = landscape ? 48 : 44;
  const hookSize = landscape ? 72 : 68;
  const hookMaxW = landscape ? Math.round(W * 0.74) : 920;
  const ruleW = landscape ? 168 : 148;
  const dotSize = landscape ? 24 : 22;
  const dateBottom = landscape ? 56 : 470;
  const dateRight = landscape ? 76 : 96;
  const dateSize = landscape ? 56 : 50;

  return (
    <AbsoluteFill>
      <Background theme={theme} />

      <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: pad }}>
        <div style={{ display: "flex", gap: 18, marginBottom: landscape ? 32 : 40 }}>
          <span style={{ width: dotSize, height: dotSize, borderRadius: "50%", background: theme.accent }} />
          <span style={{ width: dotSize, height: dotSize, borderRadius: "50%", background: theme.accent2 }} />
          <span style={{ width: dotSize, height: dotSize, borderRadius: "50%", background: theme.fg, opacity: 0.5 }} />
        </div>
        {cover.kicker ? (
          <div style={{
            fontFamily: theme.font, fontWeight: 700, fontSize: kickerSize, letterSpacing: "0.2em",
            color: theme.accent, opacity: 0.9, marginBottom: landscape ? 22 : 30, textShadow: "0 2px 12px rgba(0,0,0,0.6)",
          }}>{cover.kicker}</div>
        ) : null}
        <div style={{
          fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight: 1.2, textAlign: "center",
          maxWidth: titleMaxW, letterSpacing: `${trackEm}em`, textShadow: "0 4px 24px rgba(0,0,0,0.55)",
          textWrap: "balance",
        }}>
          {chars.map((ch, i) => ch === " " || ch === "　"
            ? <span key={i} style={{ display: "inline-block", width: "0.4em" }} />
            : <span key={i} style={{ display: "inline-block", color: accent.has(i) ? theme.accent : theme.fg }}>{ch}</span>)}
        </div>
        <div style={{ width: ruleW, height: landscape ? 6 : 5, background: theme.accent, borderRadius: 4, marginTop: landscape ? 40 : 44, marginBottom: cover.hook ? (landscape ? 30 : 34) : 0, boxShadow: `0 6px 24px ${theme.accent}55` }} />
        {cover.hook ? (
          <div style={{
            fontFamily: theme.font, fontWeight: 700, fontSize: hookSize, lineHeight: 1.35, textAlign: "center",
            maxWidth: hookMaxW, color: theme.fg, opacity: 0.9, letterSpacing: "0.02em", textShadow: "0 3px 18px rgba(0,0,0,0.6)",
            textWrap: "balance",
          }}>{cover.hook}</div>
        ) : null}
      </AbsoluteFill>

      {/* production date */}
      {cover.date ? (
        <div style={{
          position: "absolute", right: dateRight, bottom: dateBottom,
          fontFamily: theme.font, fontWeight: 800, fontSize: dateSize, letterSpacing: 4,
          color: theme.fg, opacity: 0.8, textShadow: "0 2px 14px rgba(0,0,0,0.65)",
        }}>{cover.date}</div>
      ) : null}
    </AbsoluteFill>
  );
};

export const calculateCoverMetadata: CalculateMetadataFunction<CoverProps> = ({ props }) => ({
  width: props.meta.width || 1080,
  height: props.meta.height || 1920,
  durationInFrames: 1,
  fps: 30,
});
