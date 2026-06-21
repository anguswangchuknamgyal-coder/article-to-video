// Film.tsx — the full text-animation film: one persistent ambient Background, then a Series of
// SENTENCES. Each sentence plays ONE continuous narration clip (smooth storytelling) while its
// short VERBATIM text-beats animate inside it (a nested Series, timed proportionally). Audio leads
// nothing between beats — it runs continuously across the whole sentence, so prosody never resets.
// Single-pass render => narration stays frame-accurately synced.

import React from "react";
import { AbsoluteFill, Audio, Sequence, Series, staticFile, useCurrentFrame, type CalculateMetadataFunction } from "remotion";
import type { FilmProps, Sentence, Beat } from "./types";
import { resolveTheme, type Theme } from "./theme";
import { Background } from "./Background";
import { KineticText } from "./KineticText";

const BeatText: React.FC<{ beat: Beat; theme: Theme }> = ({ beat, theme }) => {
  const frame = useCurrentFrame(); // beat-local
  return (
    <AbsoluteFill>
      <KineticText
        text={beat.text}
        emphasis={beat.emphasis}
        anim={beat.anim}
        idle={beat.idle}
        color={beat.color}
        kicker={beat.kicker}
        sheen={beat.sheen}
        frame={frame}
        durationFrames={beat.durationFrames}
        theme={theme}
      />
    </AbsoluteFill>
  );
};

const SentenceSeq: React.FC<{ sent: Sentence; theme: Theme }> = ({ sent, theme }) => (
  <AbsoluteFill>
    <Series>
      {sent.beats.map((b) => (
        <Series.Sequence key={b.id} durationInFrames={Math.max(1, b.durationFrames)}>
          <BeatText beat={b} theme={theme} />
        </Series.Sequence>
      ))}
    </Series>
    <Sequence from={sent.leadFrames}>
      <Audio src={staticFile(sent.audio)} />
    </Sequence>
  </AbsoluteFill>
);

export const Film: React.FC<FilmProps> = ({ meta, sentences }) => {
  const theme = resolveTheme(meta);
  return (
    <AbsoluteFill>
      <Background theme={theme} />
      {sentences && sentences.length > 0 && (
        <Series>
          {sentences.map((sent) => (
            <Series.Sequence key={sent.id} durationInFrames={Math.max(1, sent.slotFrames)}>
              <SentenceSeq sent={sent} theme={theme} />
            </Series.Sequence>
          ))}
        </Series>
      )}
    </AbsoluteFill>
  );
};

export const calculateFilmMetadata: CalculateMetadataFunction<FilmProps> = ({ props }) => {
  const total = (props.sentences || []).reduce((a, s) => a + Math.max(1, s.slotFrames), 0);
  return {
    durationInFrames: Math.max(1, total),
    fps: props.meta.fps || 30,
    width: props.meta.width || 1920,
    height: props.meta.height || 1080,
  };
};
