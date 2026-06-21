// SmokeTest.tsx — no external assets; renders to prove the toolchain + CJK fonts work.
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export const SmokeTest: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = interpolate(frame, [0, durationInFrames], [0, 1]);
  const opacity = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${p * 360}deg,#10131a,#2a1840)` }}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{
          fontFamily: "-apple-system,'PingFang SC','Hiragino Sans GB',sans-serif",
          fontSize: 96, fontWeight: 900, color: "#fff", opacity, textShadow: "0 4px 30px rgba(0,0,0,.6)",
        }}>
          {title}
        </div>
      </AbsoluteFill>
      <div style={{
        position: "absolute", top: 540 + Math.sin(p * Math.PI * 2) * 200,
        left: 200 + p * 1500, width: 90, height: 90, borderRadius: "50%",
        background: "#ffd166", boxShadow: "0 0 60px #ffd16699",
      }} />
    </AbsoluteFill>
  );
};
