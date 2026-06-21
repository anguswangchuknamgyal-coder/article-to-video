// theme.ts — resolves a render Theme from a bespoke per-article background spec (preferred)
// or a named preset fallback. No rounded CJK font is installed, so "cute" comes from MOTION.

import type { BackgroundSpec, Meta } from "./types";

export const HEAVY_CJK = "'PingFang SC','Hiragino Sans GB','Heiti SC','STHeiti',sans-serif";
export const SERIF_CJK = "'Songti SC','STSong','Hiragino Mincho ProN',serif";
export const ROUND_CJK = "'Yuanti SC','Hiragino Maru Gothic ProN','PingFang SC','Hiragino Sans GB',sans-serif";

export type Theme = {
  colors: string[];
  gtype: "radial" | "linear";
  angle: number;
  drift: boolean;
  shapes: string;
  fg: string;
  accent: string;
  accent2: string;
  font: string;
  ambient: string[];
  ambientOpacity: number;
};

function resolveFont(f?: string): string {
  if (!f) return HEAVY_CJK;
  if (f === "heavy") return HEAVY_CJK;
  if (f === "serif") return SERIF_CJK;
  if (f === "round") return ROUND_CJK;
  return f;
}

// Named presets — fallback / starting points for the visual-design expert to riff on. Each is a
// bespoke atmospheric backdrop (dark, so big light text stays legible) inspired by a design
// tradition or famous work. Pick one close to the article's mood, then customize meta.background.
export const PRESETS: Record<string, BackgroundSpec> = {
  // —— originals ——
  warm:   { type: "radial", colors: ["#1f2230", "#0c0e15"], fg: "#f3ead6", accent: "#ffb454", accent2: "#ff7a59", font: "heavy", ambient: ["glow", "dust"], drift: true, shapes: "orbs" },
  ink:    { type: "radial", colors: ["#211c17", "#0e0c0a"], fg: "#efe9dc", accent: "#d9b65f", accent2: "#cf6a4c", font: "serif", ambient: ["dust"], drift: true, shapes: "none" },
  candy:  { type: "linear", angle: 135, colors: ["#2a1a4a", "#3a1530", "#120d22"], fg: "#ffffff", accent: "#ffd23f", accent2: "#4ad7d1", font: "heavy", ambient: ["bokeh", "glow"], drift: true, shapes: "blobs" },
  ocean:  { type: "radial", colors: ["#0e2536", "#06121b"], fg: "#eaf6ff", accent: "#5ec8ff", accent2: "#ff9ecb", font: "heavy", ambient: ["glow", "dust"], drift: true, shapes: "rings" },
  forest: { type: "radial", colors: ["#132116", "#0a130c"], fg: "#eef6e8", accent: "#9bd17a", accent2: "#e0c068", font: "heavy", ambient: ["fireflies"], drift: true, shapes: "orbs" },
  mono:   { type: "radial", colors: ["#191919", "#070707"], fg: "#fafafa", accent: "#ffd166", accent2: "#9aa7b0", font: "heavy", ambient: ["dust"], drift: false, shapes: "grid" },

  // —— cinematic / 影视 ——
  noir:      { type: "radial", colors: ["#161616", "#0a0a0a", "#040404"], fg: "#f2f2f2", accent: "#d9c27a", accent2: "#9aa0a6", font: "serif", ambient: ["grain", "godrays"], drift: true, shapes: "none" },         // 黑色电影
  cyberpunk: { type: "radial", colors: ["#06121a", "#051921", "#020608"], fg: "#eafdff", accent: "#00f0ff", accent2: "#ff003c", font: "heavy", ambient: ["rain", "glow", "scanlines"], drift: true, shapes: "grid" }, // 银翼杀手
  tron:      { type: "radial", colors: ["#02060a", "#020a10", "#000305"], fg: "#d6fbff", accent: "#00e5ff", accent2: "#ff7a00", font: "heavy", ambient: ["glow", "scanlines"], drift: true, shapes: "horizon" },      // 创战纪
  matrix:    { type: "radial", colors: ["#02160a", "#010d06", "#000503"], fg: "#c8ffd0", accent: "#00ff66", accent2: "#0aff9d", font: "heavy", ambient: ["scanlines", "dust"], drift: true, shapes: "grid" },          // 黑客帝国
  dune:      { type: "radial", colors: ["#2a1b0e", "#3a2410", "#160d06"], fg: "#ffe9c7", accent: "#ffae5a", accent2: "#c25a2c", font: "serif", ambient: ["dust", "godrays"], drift: true, shapes: "none" },             // 沙丘

  // —— retro / 复古未来 ——
  synthwave: { type: "linear", angle: 180, colors: ["#2a0a4a", "#3a0d52", "#10061f"], fg: "#ffe9ff", accent: "#ff2e97", accent2: "#2de2e6", font: "heavy", ambient: ["glow", "scanlines"], drift: true, shapes: "horizon" }, // 合成波 Outrun
  vaporwave: { type: "linear", angle: 160, colors: ["#2a1747", "#3a1f5e", "#140a26"], fg: "#fdf0ff", accent: "#ff6ad5", accent2: "#8be9fd", font: "heavy", ambient: ["bokeh", "scanlines"], drift: true, shapes: "horizon" }, // 蒸汽波
  miami:     { type: "linear", angle: 160, colors: ["#08313a", "#2a1140", "#0a1020"], fg: "#eafcff", accent: "#ff5da2", accent2: "#2bd9c4", font: "heavy", ambient: ["glow", "bokeh"], drift: true, shapes: "horizon" },     // 迈阿密风云
  film:      { type: "radial", colors: ["#221a12", "#16100a", "#0b0805"], fg: "#f0e6d2", accent: "#c8a15a", accent2: "#8a5a3c", font: "serif", ambient: ["grain", "dust"], drift: true, shapes: "none" },                  // 复古胶片

  // —— cosmos / 天文 ——
  aurora:      { type: "radial", colors: ["#08131f", "#06101a", "#03080f"], fg: "#eaf6ff", accent: "#7cffcb", accent2: "#b388ff", font: "heavy", ambient: ["aurora", "stars"], drift: true, shapes: "none" },        // 极光
  cosmos:      { type: "radial", colors: ["#0a0e27", "#060818", "#02030a"], fg: "#f0f3ff", accent: "#8ab4ff", accent2: "#c792ea", font: "heavy", ambient: ["stars", "glow"], drift: true, shapes: "rings" },          // 星河
  nebula:      { type: "radial", colors: ["#1a0b2e", "#0b1a2e", "#08060f"], fg: "#f0eaff", accent: "#c792ea", accent2: "#57d1c9", font: "heavy", ambient: ["stars", "glow", "bokeh"], drift: true, shapes: "none" },   // 星云
  starrynight: { type: "radial", colors: ["#0b1d4d", "#13346b", "#08122f"], fg: "#ffe08a", accent: "#ffd24a", accent2: "#6f9ce8", font: "serif", ambient: ["stars", "glow"], drift: true, shapes: "rings" },           // 梵高·星夜

  // —— art / 艺术 ——
  klein:   { type: "radial", colors: ["#0a1a8f", "#06106b", "#020a3f"], fg: "#eef2ff", accent: "#ffd166", accent2: "#9ab4ff", font: "heavy", ambient: ["glow", "dust"], drift: true, shapes: "none" },     // 克莱因蓝 IKB
  rothko:  { type: "linear", angle: 90, colors: ["#7a2218", "#3a1410", "#220b08"], fg: "#f3e3d0", accent: "#ff7a4d", accent2: "#c23b22", font: "serif", ambient: ["grain"], ambientOpacity: 0.35, drift: true, shapes: "blobs" }, // 罗斯科·色域
  gold:    { type: "radial", colors: ["#15120a", "#0c0a05", "#050402"], fg: "#f7eccf", accent: "#e8c45a", accent2: "#b8860b", font: "serif", ambient: ["grain"], drift: true, shapes: "beams" },           // Art Deco 鎏金
  swiss:   { type: "linear", angle: 180, colors: ["#0c1a2e", "#0a1320", "#060d18"], fg: "#ffffff", accent: "#ff3b30", accent2: "#4a90d9", font: "heavy", ambient: [], drift: false, shapes: "grid" },      // 瑞士国际主义

  // —— oriental / 东方 ——
  shanshui: { type: "linear", angle: 150, colors: ["#0c2230", "#103a3a", "#08161c"], fg: "#eef7ee", accent: "#5fb6a8", accent2: "#d9b65f", font: "serif", ambient: ["dust", "godrays"], drift: true, shapes: "rings" }, // 青绿山水
  ukiyoe:   { type: "linear", angle: 150, colors: ["#0a1a33", "#10294a", "#06101f"], fg: "#f3efe0", accent: "#e8e2cf", accent2: "#4a86b8", font: "serif", ambient: ["dust"], drift: true, shapes: "rings" },             // 浮世绘·神奈川
  crimson:  { type: "radial", colors: ["#2a0a0a", "#1a0606", "#0e0303"], fg: "#ffe9d6", accent: "#ffd24a", accent2: "#e23e3e", font: "serif", ambient: ["dust", "glow"], drift: true, shapes: "none" },                  // 故宫红
  wabi:     { type: "radial", colors: ["#1f1b16", "#15120d", "#0c0a07"], fg: "#ece4d6", accent: "#b08968", accent2: "#7d8471", font: "serif", ambient: ["dust"], drift: true, shapes: "none" },                          // 侘寂

  // —— nature / 自然四季 ——
  sakura:  { type: "radial", colors: ["#2a1722", "#3a1f2e", "#160b13"], fg: "#ffeef4", accent: "#ff8fb3", accent2: "#ffd1dc", font: "serif", ambient: ["petals", "bokeh"], drift: true, shapes: "orbs" },   // 樱
  autumn:  { type: "radial", colors: ["#2a1a10", "#1c1108", "#120a05"], fg: "#ffeede", accent: "#ff8c42", accent2: "#e23e2c", font: "serif", ambient: ["embers", "dust"], drift: true, shapes: "orbs" },    // 秋日
  winter:  { type: "radial", colors: ["#0e1822", "#0a1018", "#06090f"], fg: "#eef6ff", accent: "#aee3ff", accent2: "#cfd8e3", font: "heavy", ambient: ["snow", "glow"], drift: true, shapes: "none" },      // 寒霜
  mint:    { type: "radial", colors: ["#0c2a28", "#08201f", "#041413"], fg: "#eafff9", accent: "#5fe0c0", accent2: "#ffd6e0", font: "heavy", ambient: ["bokeh"], drift: true, shapes: "orbs" },             // 薄荷 / Tiffany
  emerald: { type: "radial", colors: ["#07211a", "#04130f", "#020a07"], fg: "#eafff2", accent: "#d9b65f", accent2: "#4fd1a0", font: "serif", ambient: ["godrays", "dust"], drift: true, shapes: "none" },  // 祖母绿
};

export function specToTheme(spec: BackgroundSpec): Theme {
  return {
    colors: spec.colors && spec.colors.length ? spec.colors : ["#1f2230", "#0c0e15"],
    gtype: spec.type || "radial",
    angle: spec.angle ?? 160,
    drift: spec.drift ?? true,
    shapes: spec.shapes || "none",
    fg: spec.fg || "#f3ead6",
    accent: spec.accent || "#ffb454",
    accent2: spec.accent2 || "#ff7a59",
    font: resolveFont(spec.font),
    ambient: spec.ambient || ["glow", "dust"],
    ambientOpacity: spec.ambientOpacity ?? 0.5,
  };
}

// Prefer the bespoke per-article background; fall back to a named preset.
export function resolveTheme(meta: Pick<Meta, "theme" | "background">): Theme {
  if (meta?.background?.colors?.length) return specToTheme(meta.background);
  return specToTheme(PRESETS[meta?.theme] || PRESETS.warm);
}
