// types.ts — props for the kinetic-typography video. Text is the protagonist; the background
// is a bespoke per-article design (meta.background). NOTE: `type` aliases (not interface) so
// props satisfy Record<string, unknown>.

// A bespoke background "design" the visual-design expert proposes per article (user-approved).
export type BackgroundSpec = {
  name?: string;                 // short label, e.g. "深夜暖灯"
  type?: "radial" | "linear";    // gradient kind
  angle?: number;                // for linear gradient (deg)
  colors: string[];              // gradient stops (2-4)
  fg: string;                    // text color
  accent: string;                // emphasis color
  accent2: string;               // secondary accent (decoration/gradient end)
  font?: string;                 // "heavy" | "serif" | full CSS font stack
  ambient?: string[];            // Effects layers (glow/dust/bokeh/fireflies/godrays/grain/colorsweep…)
  ambientOpacity?: number;       // 0..1 (keep subtle, ~0.5)
  drift?: boolean;               // slowly animate the gradient (alive background)
  shapes?: string;               // "none" | "orbs" | "blobs" | "rings" | "grid"
};

export type Meta = {
  title: string;
  subtitle: string;
  theme: string;                 // named preset fallback if no background spec
  background?: BackgroundSpec;    // bespoke per-article design (preferred)
  idle?: string;                 // default idle behavior for all segments
  colorMode?: string;            // default color mode for all segments
  lang: string;
  fps: number;
  width: number;
  height: number;
};

// storyboard authoring beat (a short phrase shown as one kinetic-text unit)
export type Segment = {
  id: string;
  text: string;          // VERBATIM article text (read aloud + shown)
  emphasis: string[];
  anim: string;          // entrance personality (see KineticText ENTRANCES)
  idle?: string;         // idle behavior override
  color?: string;        // color mode override
  kicker?: string;       // optional eyebrow/kicker label (premium beats)
  sheen?: boolean;       // one-shot specular sweep after a premium block entrance lands
  pauseAfterMs?: number; // pause after this beat (sentence-end ~320, clause ~150)
};

// a rendered beat = a storyboard beat with its computed on-screen duration
export type Beat = {
  id: string;
  text: string;
  emphasis: string[];
  anim: string;
  idle?: string;
  color?: string;
  kicker?: string;
  sheen?: boolean;
  durationFrames: number;
};

// a SENTENCE = ONE continuous narration clip + the short text-beats shown over it. Audio is
// synthesized per sentence (smooth storytelling, prosody never resets); the beats are timed inside
// the sentence proportionally to their characters, with a lead before and a pause after (no gaps).
export type Sentence = {
  id: string;
  audio: string;
  leadFrames: number;    // text leads the voice at the sentence start
  audioFrames: number;
  pauseFrames: number;   // hold after the sentence
  slotFrames: number;    // lead + audioFrames + pause
  startFrame: number;
  beats: Beat[];
};

export type FilmProps = {
  meta: Meta;
  totalFrames: number;
  sentences: Sentence[];
};

export type CoverProps = {
  meta: { width: number; height: number; theme: string; background?: BackgroundSpec };
  cover: {
    title: string;
    subtitle: string;
    accentWords: string[];
    kicker?: string;     // small label above the title (e.g. a book/series name)
    hook?: string;       // one verbatim hook line below the title (金句)
    date: string;        // production date, shown bottom-right (e.g. "2026.06.18")
  };
};

export type BgSampleProps = {
  meta: Meta;
  sampleText: string;
};
