// KineticText.tsx — the protagonist. Big VERBATIM text where every character can perform.
//
// TWO layers live here:
//  • CUTE layer (the original 16): per-char springy entrances (bounce/roll/spin/shake/scroll/flip/
//    scatter/…) + idle wiggle (jiggle/shake/wave/pulse/sway/float) + multi-hue color modes
//    (accentbeat/gradient/cycle/duotone/rainbow). Emphasis words enlarge + accent + hop. Playful.
//  • PREMIUM layer (the high-end "pure-text PPT / keynote" set — Apple / apple.com / SpaceX-HUD):
//    calm, sophisticated reveals that resolve to dead-still, razor-sharp, perfectly tracked type.
//      block: riseSettle / focusIn / maskRise / maskWipeLR / trackIn / monolabel / clauseBuild /
//             quoteFrame / rgbSplit
//      char : charFocus / decode / terminal
//    Premium beats use a tighter type ladder, em tracking, tight leading, balanced wrap, a lighter
//    sharper shadow, color-ONLY emphasis (no hop), idle:none, and optional kicker + one-shot sheen.
//
// Everything is a PURE FUNCTION of the frame (deterministic across Remotion's parallel/out-of-order
// render). Randomness only from a seeded PRNG; per-frame garbage/jitter is drawn INLINE keyed to
// (seed, i, frame) and never stored. No full-screen blur; transient per-block blur decays to 0 and
// the filter is dropped (filter:'none') the instant it rounds to 0 so Chromium frees the layer.

import React, { useMemo } from "react";
import { spring, interpolate, useVideoConfig, Easing } from "remotion";
import type { CSSProperties } from "react";
import { mulberry32, hashString } from "./prng";
import { SERIF_CJK } from "./theme";
import type { Theme } from "./theme";

// ---- cute layer ----
export const CUTE_ENTRANCES = [
  "bounce", "hop", "pop", "drop", "wobble", "roll", "spin",
  "shake", "scroll", "flip", "elastic", "scatter", "zoom", "swing", "wave", "typewriter",
  // rotate / jump family (inspired by Animate.css flippers·rotating·specials + GSAP SplitText)
  "tumble", "cartwheel", "flipX", "coin", "helix", "jackbox", "boing", "vortex",
];
// ---- premium layer (high-end PPT / keynote) ----
export const PREMIUM_BLOCK = ["riseSettle", "focusIn", "maskRise", "maskWipeLR", "trackIn", "monolabel", "clauseBuild", "quoteFrame", "rgbSplit", "depthPush", "unfold", "stampIn"];
export const PREMIUM_CHAR = ["charFocus", "decode", "terminal"];
export const PREMIUM_ENTRANCES = [...PREMIUM_BLOCK, ...PREMIUM_CHAR];
export const ENTRANCES = [...CUTE_ENTRANCES, ...PREMIUM_ENTRANCES];
export const IDLES = ["jiggle", "shake", "wave", "pulse", "sway", "float", "tada", "jello", "none"];
export const COLORS = ["accentbeat", "gradient", "cycle", "duotone", "rainbow"];

const PREMIUM_BLOCK_SET = new Set(PREMIUM_BLOCK);
const PREMIUM_CHAR_SET = new Set(PREMIUM_CHAR);
const PREMIUM_SET = new Set(PREMIUM_ENTRANCES);

// mono stack for embedded Latin/digits on aerospace-flavored beats
const MONO_HUD = "'SF Mono','JetBrains Mono','Roboto Mono',ui-monospace,monospace";
// seeded garbage alphabet for the HUD decode effect (katakana + CJK strokes + digits + symbols)
const GLYPHSET = [..."ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿ一二三人十丁九〇上下口日0123456789#*<>/=+%░▒"];

type Props = {
  text: string;
  emphasis: string[];
  anim: string;
  idle?: string;
  color?: string;
  kicker?: string;       // optional eyebrow/kicker label (premium beats)
  sheen?: boolean;       // one-shot specular sweep after a premium block entrance lands
  frame: number;         // segment-local frame (0 at slot start; visuals lead audio)
  durationFrames: number;
  theme: Theme;
};

function emphasisIndices(text: string, emphasis: string[]): Set<number> {
  const set = new Set<number>();
  for (const w of (emphasis || []).filter(Boolean)) {
    let from = 0;
    for (;;) { const i = text.indexOf(w, from); if (i < 0) break; for (let k = 0; k < w.length; k++) set.add(i + k); from = i + w.length; }
  }
  return set;
}
function fontFor(len: number): number {
  if (len <= 8) return 150;  // display
  if (len <= 14) return 126; // title
  if (len <= 22) return 104; // title-sm
  if (len <= 34) return 84;  // body
  if (len <= 46) return 70;
  return 60;
}
// mix two hex colors
function mix(a: string, b: string, t: number): string {
  const pa = a.replace("#", ""), pb = b.replace("#", "");
  const na = parseInt(pa.length === 3 ? pa.split("").map((c) => c + c).join("") : pa, 16);
  const nb = parseInt(pb.length === 3 ? pb.split("").map((c) => c + c).join("") : pb, 16);
  const r = Math.round(((na >> 16) & 255) * (1 - t) + ((nb >> 16) & 255) * t);
  const g = Math.round(((na >> 8) & 255) * (1 - t) + ((nb >> 8) & 255) * t);
  const bch = Math.round((na & 255) * (1 - t) + (nb & 255) * t);
  return `rgb(${r},${g},${bch})`;
}
const isSpace = (ch: string) => ch === " " || ch === "　";
const spacer = (ch: string, key: number) => <span key={key} style={{ display: "inline-block", width: ch === "　" ? "1em" : "0.3em" }} />;

export const KineticText: React.FC<Props> = (props) => {
  const { anim } = props;
  if (PREMIUM_BLOCK_SET.has(anim)) return <PremiumBlock {...props} />;
  return <PerCharText {...props} />;
};

// ============================================================================
// PREMIUM — block entrances (animate the whole phrase as one calm unit)
// ============================================================================
const PremiumBlock: React.FC<Props> = ({ text, emphasis, anim, kicker, sheen, frame, durationFrames, theme }) => {
  const { fps, width } = useVideoConfig();
  const chars = useMemo(() => [...text], [text]);
  const L = chars.length;
  const fontSize = fontFor(L);
  const hot = useMemo(() => emphasisIndices(text, emphasis), [text, emphasis]);
  const seed = useMemo(() => hashString(text + anim), [text, anim]);

  // premium typography
  const lineHeight = fontSize >= 104 ? 1.14 : 1.18;
  const baseLSem = fontSize >= 104 ? -0.01 : 0;       // tight tracking for big display type
  const maxW = width * 0.72;
  const pad = "0 14%";
  const shadow = "0 2px 14px rgba(0,0,0,0.5)";        // tighter/sharper than cute layer

  // color-only emphasis (no hop, no enlarge) — premium discipline
  const plain = (extra: CSSProperties = {}, mono = false) =>
    chars.map((ch, i) => {
      if (isSpace(ch)) return spacer(ch, i);
      const isHot = hot.has(i);
      const latin = mono && /[A-Za-z0-9]/.test(ch);
      return (
        <span key={i} style={{
          color: isHot ? theme.accent : theme.fg,
          ...(latin ? { fontFamily: MONO_HUD, textTransform: "uppercase" as const } : null),
          ...extra,
        }}>{ch}</span>
      );
    });

  const innerBase: CSSProperties = {
    fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight, textAlign: "center",
    maxWidth: maxW, color: theme.fg, textShadow: shadow, letterSpacing: `${baseLSem}em`,
    textWrap: "balance",
  };

  // --- compose the inner block per anim ---
  let body: React.ReactNode = null;

  if (anim === "clauseBuild") {
    body = <ClauseBuild chars={chars} hot={hot} theme={theme} frame={frame} fps={fps} fontSize={fontSize}
      lineHeight={lineHeight} baseLSem={baseLSem} shadow={shadow} maxW={maxW} text={text} />;
  } else if (anim === "quoteFrame") {
    body = <QuoteFrame text={text} hot={hot} theme={theme} frame={frame} fps={fps} fontSize={fontSize}
      lineHeight={lineHeight} maxW={maxW} shadow={shadow} />;
  } else if (anim === "rgbSplit") {
    body = <RgbSplit text={text} theme={theme} frame={frame} seed={seed} fontSize={fontSize}
      lineHeight={lineHeight} baseLSem={baseLSem} maxW={maxW} shadow={shadow} />;
  } else {
    // single-block style anims: riseSettle / focusIn / maskRise / maskWipeLR / trackIn / monolabel
    const dyn = blockStyle(anim, frame, fps, L, baseLSem);
    const mono = anim === "monolabel";
    body = (
      <div style={{ ...innerBase, ...dyn }}>
        {plain({}, mono)}
        {sheen ? <Sheen text={text} theme={theme} frame={frame} fontSize={fontSize} lineHeight={lineHeight} baseLSem={baseLSem} maxW={maxW} /> : null}
      </div>
    );
  }

  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: pad }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        {kicker ? <Kicker text={kicker} theme={theme} frame={frame} fps={fps} /> : null}
        {body}
      </div>
    </div>
  );
};

// dynamic style for the six single-block premium entrances
function blockStyle(anim: string, frame: number, fps: number, L: number, baseLSem: number): CSSProperties {
  switch (anim) {
    case "riseSettle": {
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 100 } });
      const ty = Math.round((1 - s) * 28);
      const scale = Number(interpolate(s, [0, 1], [1.05, 1]).toFixed(3));
      const blurPx = Math.round((1 - s) * 4);
      const opacity = Number(interpolate(s, [0, 0.35], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { transform: `translateY(${ty}px) scale(${scale})`, transformOrigin: "center", opacity, filter: blurPx > 0 ? `blur(${blurPx}px)` : "none" };
    }
    case "focusIn": {
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 140 } });
      const blurPx = Math.round((1 - s) * 8);
      const scale = Number(interpolate(s, [0, 1], [1.04, 1]).toFixed(3));
      const ls = Number(interpolate(s, [0, 1], [0.12, baseLSem]).toFixed(3));
      const opacity = Number(interpolate(s, [0, 0.5], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { transform: `scale(${scale})`, letterSpacing: `${ls}em`, opacity, filter: blurPx > 0 ? `blur(${blurPx}px)` : "none" };
    }
    case "maskRise": {
      const dur = L > 16 ? 24 : 20;
      const p = interpolate(frame, [0, dur], [0, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
      const top = Number(((1 - p) * 100 + 0.5).toFixed(2));
      const ty = Math.round((1 - p) * 8);
      return { clipPath: `inset(${top}% 0% -2% 0%)`, transform: `translateY(${ty}px)`, opacity: 1 };
    }
    case "maskWipeLR": {
      const dur = L > 16 ? 22 : 18;
      const p = interpolate(frame, [0, dur], [0, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.22, 1, 0.36, 1) });
      const right = Number(((1 - p) * 100 + 0.5).toFixed(2));
      const tx = Math.round((1 - p) * -6);
      return { clipPath: `inset(0% ${right}% 0% 0%)`, transform: `translateX(${tx}px)`, opacity: 1 };
    }
    case "trackIn": {
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 110 } });
      const ls = Number(interpolate(s, [0, 1], [0.16, baseLSem]).toFixed(3));
      const scale = Number(interpolate(s, [0, 1], [0.985, 1]).toFixed(3));
      const opacity = Number(interpolate(s, [0, 0.5], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { letterSpacing: `${ls}em`, transform: `scale(${scale})`, opacity };
    }
    case "monolabel": {
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 120 } });
      const ls = Number(interpolate(s, [0, 1], [0.22, 0.02]).toFixed(3));
      const ty = Math.round((1 - s) * 8);
      const opacity = Number(interpolate(s, [0, 0.6], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { letterSpacing: `${ls}em`, transform: `translateY(${ty}px)`, opacity };
    }
    case "depthPush": {
      // cinematic title-card: tips up in 3D then flattens face-on, gentle rise — gravitas
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 110 } });
      const rotX = interpolate(s, [0, 1], [16, 0]).toFixed(2);
      const scale = Number(interpolate(s, [0, 1], [0.94, 1]).toFixed(3));
      const ty = Math.round((1 - s) * 12);
      const opacity = Number(interpolate(s, [0, 0.4], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { transform: `perspective(1100px) translateY(${ty}px) rotateX(${rotX}deg) scale(${scale})`, transformOrigin: "center bottom", opacity };
    }
    case "unfold": {
      // a panel hinged at the top swings down flat into view — dramatic reveal
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 120 } });
      const rotX = interpolate(s, [0, 1], [-82, 0]).toFixed(2);
      const opacity = Number(interpolate(s, [0, 0.5], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { transform: `perspective(1000px) rotateX(${rotX}deg)`, transformOrigin: "center top", opacity };
    }
    case "stampIn": {
      // comes in oversized + soft, slams to exact size and sharpens — a heavy "stamp" for 金句
      const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 130 } });
      const scale = Number(interpolate(s, [0, 1], [1.5, 1]).toFixed(3));
      const blurPx = Math.round((1 - s) * 5);
      const opacity = Number(interpolate(s, [0, 0.3], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return { transform: `scale(${scale})`, transformOrigin: "center", opacity, filter: blurPx > 0 ? `blur(${blurPx}px)` : "none" };
    }
    default:
      return { opacity: 1 };
  }
}

// eyebrow / kicker label that fades up with a thin accent rule under it
const Kicker: React.FC<{ text: string; theme: Theme; frame: number; fps: number }> = ({ text, theme, frame, fps }) => {
  const s = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 140 } });
  const ty = Math.round((1 - s) * 6);
  const opacity = Number(interpolate(s, [0, 1], [0, 0.85], { extrapolateRight: "clamp" }).toFixed(3));
  const ruleS = spring({ frame: frame - 5, fps, config: { damping: 200, mass: 1, stiffness: 120 } });
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, transform: `translateY(${ty}px)`, opacity }}>
      <div style={{ fontFamily: theme.font, fontWeight: 700, fontSize: 34, letterSpacing: "0.22em", color: mix(theme.fg, theme.accent, 0.6), textTransform: "uppercase" }}>{text}</div>
      <div style={{ width: 90, height: 2, background: theme.accent, transform: `scaleX(${Number(Math.min(1, ruleS).toFixed(3))})`, transformOrigin: "center", borderRadius: 2 }} />
    </div>
  );
};

// keynote pull-quote: oversized faint marks swell in behind a serif phrase + an accent rule
const QuoteFrame: React.FC<{ text: string; hot: Set<number>; theme: Theme; frame: number; fps: number; fontSize: number; lineHeight: number; maxW: number; shadow: string }> = ({ text, hot, theme, frame, fps, fontSize, lineHeight, maxW, shadow }) => {
  const chars = [...text];
  const ms = spring({ frame, fps, config: { damping: 200, mass: 1, stiffness: 90 } });
  const markOp = Number(interpolate(ms, [0, 1], [0, 0.14]).toFixed(3));
  const markScale = Number(interpolate(ms, [0, 1], [0.8, 1]).toFixed(3));
  const ps = spring({ frame: frame - 4, fps, config: { damping: 200, mass: 1, stiffness: 100 } });
  const pty = Math.round((1 - Math.min(1, ps)) * 24);
  const pop = Number(interpolate(ps, [0, 0.4], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
  const ruleS = spring({ frame: frame - 10, fps, config: { damping: 200, mass: 1, stiffness: 120 } });
  const markStyle: CSSProperties = { position: "absolute", fontFamily: SERIF_CJK, fontSize: fontSize * 3.2, color: theme.accent, opacity: markOp, transform: `scale(${markScale})`, lineHeight: 1, pointerEvents: "none" };
  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
      <div style={{ position: "relative", display: "flex", justifyContent: "center" }}>
        <span style={{ ...markStyle, top: "-0.45em", left: "-0.35em" }}>「</span>
        <div style={{
          fontFamily: SERIF_CJK, fontWeight: 900, fontSize, lineHeight, textAlign: "center", maxWidth: maxW,
          textShadow: shadow, transform: `translateY(${pty}px)`, opacity: pop,
        }}>
          {chars.map((ch, i) => isSpace(ch) ? spacer(ch, i)
            : <span key={i} style={{ color: hot.has(i) ? theme.accent : theme.fg }}>{ch}</span>)}
        </div>
        <span style={{ ...markStyle, bottom: "-0.5em", right: "-0.35em" }}>」</span>
      </div>
      <div style={{ width: 96, height: 2, background: theme.accent, transform: `scaleX(${Number(Math.min(1, ruleS).toFixed(3))})`, transformOrigin: "center", borderRadius: 2 }} />
    </div>
  );
};

// hierarchy-through-time: split on CJK punctuation into clauses that fade-rise in sequence
const ClauseBuild: React.FC<{ chars: string[]; hot: Set<number>; theme: Theme; frame: number; fps: number; fontSize: number; lineHeight: number; baseLSem: number; shadow: string; maxW: number; text: string }> = ({ hot, theme, frame, fps, fontSize, lineHeight, baseLSem, shadow, maxW, text }) => {
  const clauses = useMemo(() => text.split(/(?<=[，,、；;])/).map((s) => s).filter(Boolean), [text]);
  const gap = 10;
  // map each clause back to its char-offset in the full text so emphasis indices stay correct
  let offset = 0;
  const blocks = clauses.map((clause, k) => {
    const start = offset; offset += [...clause].length;
    const local = frame - k * gap;
    const s = spring({ frame: local, fps, config: { damping: 200, mass: 1, stiffness: 120 } });
    const ty = Math.round((1 - s) * 36);
    const opacity = Number(interpolate(local, [0, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }).toFixed(3));
    return (
      <div key={k} style={{
        fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight, textAlign: "center", maxWidth: maxW,
        letterSpacing: `${baseLSem}em`, textShadow: shadow, transform: `translateY(${ty}px)`, opacity,
      }}>
        {[...clause].map((ch, j) => isSpace(ch) ? spacer(ch, j)
          : <span key={j} style={{ color: hot.has(start + j) ? theme.accent : theme.fg }}>{ch}</span>)}
      </div>
    );
  });
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>{blocks}</div>;
};

// one decisive RGB-split / transmission-lock glitch that converges to a registered sharp line
const RgbSplit: React.FC<{ text: string; theme: Theme; frame: number; seed: number; fontSize: number; lineHeight: number; baseLSem: number; maxW: number; shadow: string }> = ({ text, theme, frame, seed, fontSize, lineHeight, baseLSem, maxW, shadow }) => {
  const settle = interpolate(frame, [0, 6, 12], [1, 0.25, 0], { extrapolateRight: "clamp" });
  const jit = mulberry32((seed ^ Math.imul(frame + 1, 2246822519)) >>> 0)() * 2 - 1;
  const dx = Math.round(settle * (6 + jit * 6));
  const dy = Math.round(settle * jit * 3);
  const sideOp = Number((settle * 0.85).toFixed(3));
  const base: CSSProperties = { fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight, textAlign: "center", maxWidth: maxW, letterSpacing: `${baseLSem}em` };
  return (
    <div style={{ position: "relative", display: "flex", justifyContent: "center" }}>
      <div style={{ ...base, color: theme.fg, textShadow: shadow }}>{text}</div>
      {sideOp > 0 ? <>
        <div style={{ ...base, position: "absolute", inset: 0, color: "#ff3b4e", mixBlendMode: "screen", opacity: sideOp, transform: `translate(${dx}px,${dy}px)` }}>{text}</div>
        <div style={{ ...base, position: "absolute", inset: 0, color: "#36e0ff", mixBlendMode: "screen", opacity: sideOp, transform: `translate(${-dx}px,${-dy}px)` }}>{text}</div>
      </> : null}
    </div>
  );
};

// apple.com glass shine — a specular band sweeps once across the settled type (background-clip:text)
const Sheen: React.FC<{ text: string; theme: Theme; frame: number; fontSize: number; lineHeight: number; baseLSem: number; maxW: number }> = ({ text, theme, frame, fontSize, lineHeight, baseLSem, maxW }) => {
  const t0 = 22;
  const on = frame >= t0 && frame <= t0 + 18;
  if (!on) return null;
  const pos = interpolate(frame, [t0, t0 + 18], [120, -80], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
      <div style={{
        fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight, textAlign: "center", maxWidth: maxW, letterSpacing: `${baseLSem}em`,
        backgroundImage: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.5) 50%, transparent 65%)",
        backgroundSize: "220% 100%", backgroundPosition: `${pos.toFixed(1)}% 0`,
        WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
      }}>{text}</div>
    </div>
  );
};

// ============================================================================
// PER-CHAR — the cute layer (16 springy entrances) + premium per-char (charFocus/decode/terminal)
// ============================================================================
const PerCharText: React.FC<Props> = ({ text, emphasis, anim, idle = "jiggle", color = "accentbeat", frame, durationFrames, theme }) => {
  const { fps, width } = useVideoConfig();
  const chars = useMemo(() => [...text], [text]);
  const L = chars.length;
  const premium = PREMIUM_CHAR_SET.has(anim);
  const fontSize = fontFor(L);
  const hot = useMemo(() => emphasisIndices(text, emphasis), [text, emphasis]);
  const seed = useMemo(() => hashString(text + anim), [text, anim]);
  const rnd = useMemo(() => {
    const r = mulberry32(seed);
    return chars.map(() => ({ ph: r() * Math.PI * 2, rot0: r() * 2 - 1, ang: r() * Math.PI * 2, dist: 180 + r() * 320 }));
  }, [seed, chars.length]);

  // premium per-char beats use the tighter premium typography too
  const lineHeight = premium ? (fontSize >= 104 ? 1.14 : 1.18) : 1.32;
  const baseLS = premium ? `${fontSize >= 104 ? -0.01 : 0}em` : "1px";
  const maxW = premium ? width * 0.72 : width * 0.84;
  const pad = premium ? "0 14%" : "0 8%";
  const shadow = premium ? "0 2px 14px rgba(0,0,0,0.5)" : "0 6px 30px rgba(0,0,0,0.55)";

  const colorFor = (i: number, isHot: boolean): string => {
    if (isHot) return theme.accent;
    if (premium) return theme.fg; // premium = single ink, color-only emphasis
    switch (color) {
      case "gradient": return mix(theme.fg, theme.accent2, L > 1 ? i / (L - 1) : 0);
      case "duotone": return i % 2 ? theme.accent2 : theme.fg;
      case "cycle": { const pal = [theme.fg, theme.accent, theme.accent2]; return pal[Math.floor(i + frame * 0.05) % 3]; }
      case "rainbow": return `hsl(${Math.round((i * 28 + frame * 1.4) % 360)}, 85%, 70%)`;
      default: return theme.fg; // accentbeat
    }
  };

  // ---------- premium per-char: terminal (binary typewriter + blinking block caret) ----------
  if (anim === "terminal") {
    const charFrames = Math.max(2, Math.round((durationFrames * 0.4) / Math.max(1, L)));
    const revealed = Math.floor(frame / charFrames);
    const caretOn = frame <= durationFrames - 6 && Math.floor(frame / 8) % 2 === 0;
    const caret = (key: string) => (
      <span key={key} style={{ display: "inline-block", width: "0.12em", height: "0.92em", background: theme.accent, opacity: caretOn ? 1 : 0, transform: "translateY(0.06em)" }} />
    );
    const nodes: React.ReactNode[] = [];
    if (revealed <= 0) nodes.push(caret("caret0"));
    chars.forEach((ch, i) => {
      const vis = i < revealed;
      nodes.push(isSpace(ch) ? spacer(ch, i)
        : <span key={i} style={{ display: "inline-block", color: colorFor(i, hot.has(i)), opacity: vis ? 1 : 0 }}>{ch}</span>);
      if (i === revealed - 1) nodes.push(caret(`caret${i}`));
    });
    return <Wrap fontSize={fontSize} lineHeight={lineHeight} baseLS={baseLS} maxW={maxW} pad={pad} shadow={shadow} theme={theme} premium>{nodes}</Wrap>;
  }

  // ---------- premium per-char: decode (seeded scramble -> snap to true glyph) ----------
  if (anim === "decode") {
    const stagger = Math.min(2.6, Math.max(1.0, (durationFrames * 0.45) / Math.max(1, L)));
    const nodes = chars.map((ch, i) => {
      if (isSpace(ch)) return spacer(ch, i);
      const start = i * stagger;
      const lockFrame = Math.round(i * stagger) + 7;
      if (frame < start) return <span key={i} style={{ display: "inline-block", width: "1em", textAlign: "center", opacity: 0 }}>{ch}</span>;
      const locked = frame >= lockFrame;
      let glyph = ch;
      if (!locked) {
        const idx = Math.floor(mulberry32((seed ^ Math.imul(i + 1, 2654435761) ^ Math.imul(frame + 1, 40503)) >>> 0)() * GLYPHSET.length);
        glyph = GLYPHSET[idx];
      }
      const lockT = interpolate(frame, [start, lockFrame], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const col = locked && hot.has(i) ? theme.accent : mix(theme.accent2, theme.fg, lockT);
      const opacity = Number(interpolate(frame, [start, start + 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }).toFixed(3));
      return <span key={i} style={{ display: "inline-block", width: "1em", textAlign: "center", color: col, opacity }}>{glyph}</span>;
    });
    return <Wrap fontSize={fontSize} lineHeight={lineHeight} baseLS={baseLS} maxW={maxW} pad={pad} shadow={shadow} theme={theme} premium>{nodes}</Wrap>;
  }

  // ---------- premium per-char: charFocus (glyphs resolve soft->sharp, calm, no jelly) ----------
  if (anim === "charFocus") {
    const stagger = Math.min(2.0, Math.max(1.2, (durationFrames * 0.4) / Math.max(1, L)));
    const nodes = chars.map((ch, i) => {
      if (isSpace(ch)) return spacer(ch, i);
      const enter = frame - i * stagger;
      if (enter < 0) return <span key={i} style={{ display: "inline-block", opacity: 0 }}>{ch}</span>;
      const s = spring({ frame: enter, fps, config: { damping: 200, mass: 1, stiffness: 140 } });
      const blurPx = Math.min(6, Math.round((1 - Math.min(1, s)) * 6));
      const ty = Math.round((1 - s) * 6);
      const opacity = Number(interpolate(s, [0, 0.4], [0, 1], { extrapolateRight: "clamp" }).toFixed(3));
      return <span key={i} style={{ display: "inline-block", color: colorFor(i, hot.has(i)), opacity, transform: `translateY(${ty}px)`, filter: blurPx > 0 ? `blur(${blurPx}px)` : "none" }}>{ch}</span>;
    });
    return <Wrap fontSize={fontSize} lineHeight={lineHeight} baseLS={baseLS} maxW={maxW} pad={pad} shadow={shadow} theme={theme} premium>{nodes}</Wrap>;
  }

  // ---------- cute layer (the original 16 springy per-char entrances) ----------
  const stagger = Math.min(3.2, Math.max(1.0, (durationFrames * 0.5) / Math.max(1, L)));
  const renderChar = (ch: string, i: number) => {
    if (isSpace(ch)) return <span key={i} style={{ display: "inline-block", width: ch === "　" ? "1em" : "0.32em" }} />;
    const isHot = hot.has(i);
    const { ph, rot0, ang, dist } = rnd[i];
    const enter = frame - i * stagger;
    if (enter < 0) return <span key={i} style={{ display: "inline-block", opacity: 0 }}>{ch}</span>;

    const soft = { damping: 12, mass: 0.7, stiffness: 120 };
    const elasticCfg = { damping: 7, mass: 0.8, stiffness: 150 };
    const stiff = { damping: 26, mass: 0.6, stiffness: 220 };
    const cfg = anim === "elastic" ? elasticCfg : anim === "scroll" || anim === "typewriter" ? stiff : soft;
    const s = spring({ frame: enter, fps, config: cfg });
    const entered = enter > 6;
    const inv = 1 - Math.min(1, s);
    const opacity = interpolate(s, [0, 0.25], [0, 1], { extrapolateRight: "clamp" });
    const F = fontSize;

    // arc = up-and-down hop envelope (0 at start & landing, 1 at apex) — for jump-style entrances
    const arc = Math.sin(Math.min(1, Math.max(0, s)) * Math.PI);
    let tx = 0, ty = 0, rot = 0, rotX = 0, rotY = 0, scale = 1, origin = "center center";
    switch (anim) {
      case "drop":    ty = -0.7 * F * inv; scale = 1 - 0.1 * inv; break;
      case "pop":     scale = s; rot = 12 * rot0 * inv; break;
      case "hop":     ty = 0.4 * F * inv; rot = 10 * rot0 * inv; scale = interpolate(s, [0, 1], [0.7, 1]); break;
      case "wobble":  scale = interpolate(s, [0, 1], [0.6, 1]); rot = Math.sin(enter * 0.5) * 14 * inv; break;
      case "roll":    tx = -130 * inv; rot = -360 * inv; scale = interpolate(s, [0, 1], [0.6, 1]); break;
      case "spin":    rot = 540 * inv; scale = s; break;
      case "shake":   scale = interpolate(s, [0, 1], [0.7, 1]); tx = Math.sin(enter * 1.4) * 12 * inv; ty = Math.cos(enter * 1.7) * 8 * inv; break;
      case "scroll":  ty = 1.2 * F * inv; break;
      case "flip":    rotY = 90 * inv; scale = interpolate(s, [0, 1], [0.85, 1]); break;
      case "elastic": ty = 0.55 * F * inv; scale = interpolate(s, [0, 1], [0.5, 1]); break;
      case "scatter": tx = Math.cos(ang) * dist * inv; ty = Math.sin(ang) * dist * inv; rot = 200 * rot0 * inv; scale = s; break;
      case "zoom":    scale = interpolate(s, [0, 1], [2.4, 1]); break;
      case "swing":   rot = -70 * inv; origin = "top center"; break;
      case "typewriter": scale = interpolate(s, [0, 1], [0.92, 1]); break;
      // ---- rotate / jump family ----
      case "tumble":  ty = -0.62 * F * arc; rot = 360 * inv; scale = interpolate(s, [0, 1], [0.45, 1]); break;            // tumbling hop, one full turn
      case "cartwheel": tx = 150 * inv; rot = 720 * inv; scale = interpolate(s, [0, 1], [0.55, 1]); break;               // rolls in from the right, double spin
      case "flipX":   rotX = -100 * inv; scale = interpolate(s, [0, 1], [0.9, 1]); origin = "center"; break;             // 3D flip down (flipInX)
      case "coin":    rotY = 900 * inv; scale = interpolate(s, [0, 1], [0.7, 1]); break;                                 // spins like a flipped coin
      case "helix":   rotY = -540 * inv; ty = 0.5 * F * inv; scale = interpolate(s, [0, 1], [0.7, 1]); break;            // corkscrew descent
      case "jackbox": rot = 34 * inv * Math.cos(Math.min(1, s) * Math.PI * 1.5); scale = s; origin = "center"; break;    // unwinds out of a box (jackInTheBox)
      case "boing":   ty = -0.5 * F * arc; rot = 16 * rot0 * inv; scale = interpolate(s, [0, 1], [0.62, 1]); break;      // springy vertical jump
      case "vortex": { const a = ang + inv * 6.0; tx = Math.cos(a) * dist * inv; ty = Math.sin(a) * dist * inv; rot = 360 * rot0 * inv; scale = s; break; } // spirals inward
      case "wave":
      case "bounce":
      default:        ty = 0.5 * F * inv; scale = interpolate(s, [0, 1], [0.5, 1]); break;
    }

    // jelly squash-stretch pulse on landing
    const pulse = Math.sin(Math.min(Math.max(enter, 0), 12) / 12 * Math.PI);
    const sx = scale * (1 - 0.12 * pulse), sy = scale * (1 + 0.18 * pulse);

    // idle behavior
    let iX = 0, iY = 0, iR = 0, iS = 1, iSkew = 0;
    if (entered) {
      switch (idle) {
        case "shake": iX = Math.sin(frame * 0.9 + ph) * 1.6; iY = Math.cos(frame * 1.1 + ph) * 1.2; iR = Math.sin(frame * 1.3 + ph) * 1.2; break;
        case "wave":  iY = Math.sin(frame * 0.09 + i * 0.55) * 6; break;
        case "pulse": iS = 1 + 0.05 * Math.sin(frame * 0.08 + ph); break;
        case "sway":  iR = Math.sin(frame * 0.05 + ph) * 3.2; break;
        case "float": iY = Math.sin(frame * 0.035 + ph) * 5; break;
        case "tada":  { const k = 0.5 + 0.5 * Math.sin(frame * 0.07 + ph); iS = 1 + 0.06 * k; iR = Math.sin(frame * 0.28 + ph) * 3 * k; break; } // breathing "ta-da" pop
        case "jello": iSkew = Math.sin(frame * 0.16 + ph) * 4 * Math.max(0, Math.sin(frame * 0.04 + ph)); break;                                 // wobbly jelly skew
        case "none":  break;
        case "jiggle":
        default:      iY = Math.sin(frame * 0.06 + ph) * 3; iR = Math.sin(frame * 0.05 + ph) * 1.5; break;
      }
    }

    const emph = isHot ? 1.16 : 1;
    const emphHop = isHot && entered ? -Math.max(0, Math.sin(frame * 0.08 + ph)) * 10 : 0;
    const fx = sx * emph * iS, fy = sy * emph * iS;

    const style: CSSProperties = {
      display: "inline-block",
      color: colorFor(i, isHot),
      opacity,
      transformOrigin: origin,
      transform: `translate(${(tx + iX).toFixed(2)}px, ${(ty + iY + emphHop).toFixed(2)}px) rotate(${(rot + iR).toFixed(2)}deg) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) skewX(${iSkew.toFixed(2)}deg) scale(${fx.toFixed(3)}, ${fy.toFixed(3)})`,
      willChange: "transform",
    };
    return <span key={i} style={style}>{ch}</span>;
  };

  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: pad, perspective: 900 }}>
      <div style={{
        fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight, textAlign: "center",
        maxWidth: maxW, color: theme.fg, textShadow: shadow, letterSpacing: baseLS,
      }}>
        {chars.map(renderChar)}
      </div>
    </div>
  );
};

// shared centered wrapper for premium per-char beats
const Wrap: React.FC<{ fontSize: number; lineHeight: number; baseLS: string; maxW: number; pad: string; shadow: string; theme: Theme; premium?: boolean; children: React.ReactNode }> = ({ fontSize, lineHeight, baseLS, maxW, pad, shadow, theme, children }) => (
  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: pad }}>
    <div style={{ fontFamily: theme.font, fontWeight: 900, fontSize, lineHeight, textAlign: "center", maxWidth: maxW, color: theme.fg, textShadow: shadow, letterSpacing: baseLS }}>
      {children}
    </div>
  </div>
);
