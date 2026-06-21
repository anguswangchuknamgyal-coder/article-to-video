// BgSample.tsx — a short clip of the bespoke Background + one sample animated line, so the
// user can approve the per-article background design BEFORE committing (the bg verify gate).

import React from "react";
import { AbsoluteFill, useCurrentFrame, type CalculateMetadataFunction } from "remotion";
import type { BgSampleProps } from "./types";
import { resolveTheme } from "./theme";
import { Background } from "./Background";
import { KineticText } from "./KineticText";

export const BgSample: React.FC<BgSampleProps> = ({ meta, sampleText }) => {
  const theme = resolveTheme(meta);
  const frame = useCurrentFrame();
  const text = sampleText || meta.title || "文字会跳舞";
  return (
    <AbsoluteFill>
      <Background theme={theme} />
      <KineticText text={text} emphasis={[]} anim="riseSettle" idle="none" color={meta.colorMode} frame={frame} durationFrames={90} theme={theme} />
    </AbsoluteFill>
  );
};

export const calculateBgSampleMetadata: CalculateMetadataFunction<BgSampleProps> = ({ props }) => ({
  width: props.meta?.width || 1920,
  height: props.meta?.height || 1080,
  durationInFrames: 120,
  fps: props.meta?.fps || 30,
});
