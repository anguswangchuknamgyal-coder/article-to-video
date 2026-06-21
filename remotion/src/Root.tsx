import React from "react";
import { Composition } from "remotion";
import { Film, calculateFilmMetadata } from "./Film";
import { Cover, calculateCoverMetadata } from "./Cover";
import { BgSample, calculateBgSampleMetadata } from "./BgSample";
import { SmokeTest } from "./SmokeTest";
import type { FilmProps, CoverProps, BgSampleProps } from "./types";

const DEMO_FILM: FilmProps = {
  meta: { title: "示例标题", subtitle: "", theme: "warm", lang: "zh", fps: 30, width: 1920, height: 1080 },
  totalFrames: 1,
  sentences: [], // real sentences come from --props at render time
};

const DEMO_COVER: CoverProps = {
  meta: { width: 1080, height: 1920, theme: "warm" },
  cover: { title: "笨笨的文字会跳舞", subtitle: "", accentWords: ["跳舞"], date: "2026.06.18" },
};

const DEMO_BG: BgSampleProps = {
  meta: { title: "示例背景", subtitle: "", theme: "warm", lang: "zh", fps: 30, width: 1920, height: 1080 },
  sampleText: "文字会跳舞",
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Film"
      component={Film}
      calculateMetadata={calculateFilmMetadata}
      durationInFrames={120}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={DEMO_FILM}
    />
    <Composition
      id="Cover"
      component={Cover}
      calculateMetadata={calculateCoverMetadata}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={DEMO_COVER}
    />
    <Composition
      id="BgSample"
      component={BgSample}
      calculateMetadata={calculateBgSampleMetadata}
      durationInFrames={120}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={DEMO_BG}
    />
    <Composition
      id="SmokeTest"
      component={SmokeTest}
      durationInFrames={90}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ title: "工具链自检 OK ✓" }}
    />
  </>
);
