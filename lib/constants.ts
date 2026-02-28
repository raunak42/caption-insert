import type {
  CaptionStyle,
  HighlightStyle,
  CaptionSettings,
  StylePreset,
} from "./types";

// === Default Styles ===

const comicPopStyle: CaptionStyle = {
  id: "comic-pop",
  name: "Comic Pop",
  fontFamily: "var(--font-bangers)",
  fontVariableClass: "--font-bangers",
  fontSize: 64,
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 4,
  shadowEnabled: true,
  shadowColor: "rgba(0,0,0,0.8)",
  shadowOffsetX: 3,
  shadowOffsetY: 3,
  shadowBlur: 0,
  textTransform: "uppercase",
  letterSpacing: 2,
  wordSpacing: 0,
  animation: "pop",
};

const neonGlowStyle: CaptionStyle = {
  id: "neon-glow",
  name: "Neon Glow",
  fontFamily: "var(--font-bungee)",
  fontVariableClass: "--font-bungee",
  fontSize: 56,
  color: "#00FFFF",
  strokeColor: "#000000",
  strokeWidth: 0,
  shadowEnabled: true,
  shadowColor: "rgba(0,255,255,0.6)",
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  shadowBlur: 20,
  textTransform: "uppercase",
  letterSpacing: 1,
  wordSpacing: 0,
  animation: "fade",
};

const rawMarkerStyle: CaptionStyle = {
  id: "raw-marker",
  name: "Raw Marker",
  fontFamily: "var(--font-permanent-marker)",
  fontVariableClass: "--font-permanent-marker",
  fontSize: 60,
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 3,
  shadowEnabled: true,
  shadowColor: "rgba(0,0,0,0.5)",
  shadowOffsetX: 2,
  shadowOffsetY: 2,
  shadowBlur: 4,
  textTransform: "none",
  letterSpacing: 1,
  wordSpacing: 0,
  animation: "none",
};

const cleanBoldStyle: CaptionStyle = {
  id: "clean-bold",
  name: "Clean Bold",
  fontFamily: "var(--font-russo-one)",
  fontVariableClass: "--font-russo-one",
  fontSize: 58,
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 2,
  shadowEnabled: true,
  shadowColor: "rgba(0,0,0,0.4)",
  shadowOffsetX: 1,
  shadowOffsetY: 1,
  shadowBlur: 2,
  textTransform: "uppercase",
  letterSpacing: 1,
  wordSpacing: 0,
  animation: "slide-up",
};

const softRoundStyle: CaptionStyle = {
  id: "soft-round",
  name: "Soft Round",
  fontFamily: "var(--font-fredoka)",
  fontVariableClass: "--font-fredoka",
  fontSize: 60,
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 0,
  shadowEnabled: true,
  shadowColor: "rgba(0,0,0,0.6)",
  shadowOffsetX: 0,
  shadowOffsetY: 4,
  shadowBlur: 8,
  textTransform: "none",
  letterSpacing: 0,
  wordSpacing: 0,
  animation: "fade",
};

const retroWaveStyle: CaptionStyle = {
  id: "retro-wave",
  name: "Retro Wave",
  fontFamily: "var(--font-righteous)",
  fontVariableClass: "--font-righteous",
  fontSize: 62,
  color: "#FFD700",
  strokeColor: "#000000",
  strokeWidth: 3,
  shadowEnabled: true,
  shadowColor: "rgba(0,0,0,0.7)",
  shadowOffsetX: 3,
  shadowOffsetY: 3,
  shadowBlur: 0,
  textTransform: "uppercase",
  letterSpacing: 2,
  wordSpacing: 0,
  animation: "pop",
};

const funThickStyle: CaptionStyle = {
  id: "fun-thick",
  name: "Fun Thick",
  fontFamily: "var(--font-lilita-one)",
  fontVariableClass: "--font-lilita-one",
  fontSize: 64,
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 4,
  shadowEnabled: true,
  shadowColor: "rgba(0,0,0,0.6)",
  shadowOffsetX: 2,
  shadowOffsetY: 4,
  shadowBlur: 0,
  textTransform: "none",
  letterSpacing: 1,
  wordSpacing: 0,
  animation: "bounce",
};

const tacticalStyle: CaptionStyle = {
  id: "tactical",
  name: "Tactical",
  fontFamily: "var(--font-black-ops-one)",
  fontVariableClass: "--font-black-ops-one",
  fontSize: 54,
  color: "#00FF41",
  strokeColor: "#000000",
  strokeWidth: 3,
  shadowEnabled: true,
  shadowColor: "rgba(0,255,65,0.3)",
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  shadowBlur: 10,
  textTransform: "uppercase",
  letterSpacing: 3,
  wordSpacing: 0,
  animation: "none",
};

// === Highlight Presets ===

const yellowBgHighlight: HighlightStyle = {
  enabled: true,
  type: "background",
  color: "#000000",
  backgroundColor: "#FFFF00",
  scale: 1.0,
  shadowEnabled: true,
};

const cyanGlowHighlight: HighlightStyle = {
  enabled: true,
  type: "glow",
  color: "#00FFFF",
  backgroundColor: "#000000",
  scale: 1.0,
  shadowEnabled: true,
};

const redColorHighlight: HighlightStyle = {
  enabled: true,
  type: "color",
  color: "#FF3333",
  backgroundColor: "#000000",
  scale: 1.0,
  shadowEnabled: true,
};

const whiteOutlineHighlight: HighlightStyle = {
  enabled: true,
  type: "outline",
  color: "#FFFFFF",
  backgroundColor: "#000000",
  scale: 1.0,
  shadowEnabled: true,
};

const scaleHighlight: HighlightStyle = {
  enabled: true,
  type: "scale",
  color: "#FFFFFF",
  backgroundColor: "#000000",
  scale: 1.2,
  shadowEnabled: true,
};

const pinkBgHighlight: HighlightStyle = {
  enabled: true,
  type: "background",
  color: "#FFFFFF",
  backgroundColor: "#FF1493",
  scale: 1.0,
  shadowEnabled: true,
};

const orangeColorHighlight: HighlightStyle = {
  enabled: true,
  type: "color",
  color: "#FF8C00",
  backgroundColor: "#000000",
  scale: 1.0,
  shadowEnabled: true,
};

const whiteBgHighlight: HighlightStyle = {
  enabled: true,
  type: "background",
  color: "#000000",
  backgroundColor: "#FFFFFF",
  scale: 1.0,
  shadowEnabled: true,
};

// === Style Presets ===

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "comic-pop",
    name: "Comic Pop",
    style: comicPopStyle,
    highlight: yellowBgHighlight,
  },
  {
    id: "neon-glow",
    name: "Neon Glow",
    style: neonGlowStyle,
    highlight: cyanGlowHighlight,
  },
  {
    id: "raw-marker",
    name: "Raw Marker",
    style: rawMarkerStyle,
    highlight: redColorHighlight,
  },
  {
    id: "clean-bold",
    name: "Clean Bold",
    style: cleanBoldStyle,
    highlight: whiteOutlineHighlight,
  },
  {
    id: "soft-round",
    name: "Soft Round",
    style: softRoundStyle,
    highlight: scaleHighlight,
  },
  {
    id: "retro-wave",
    name: "Retro Wave",
    style: retroWaveStyle,
    highlight: pinkBgHighlight,
  },
  {
    id: "fun-thick",
    name: "Fun Thick",
    style: funThickStyle,
    highlight: orangeColorHighlight,
  },
  {
    id: "tactical",
    name: "Tactical",
    style: tacticalStyle,
    highlight: whiteBgHighlight,
  },
];

// === Default Settings ===

export const DEFAULT_SETTINGS: CaptionSettings = {
  style: {
    ...comicPopStyle,
    strokeWidth: 0,
  },
  highlight: yellowBgHighlight,
  position: { x: 50, y: 80 },
  wordsPerGroup: 3,
};

export const WORDS_PER_GROUP_OPTIONS = [
  { value: 0, label: "Intelligent Fit" },
  { value: 1, label: "1 Word" },
  { value: 2, label: "2 Words" },
  { value: 3, label: "3 Words" },
  { value: 4, label: "4 Words" },
  { value: 5, label: "5 Words" },
  { value: 999, label: "Sentence" },
];

export const HIGHLIGHT_TYPE_OPTIONS = [
  { value: "background" as const, label: "Background", description: "Colored box behind word" },
  { value: "color" as const, label: "Color", description: "Change text color" },
  { value: "scale" as const, label: "Scale", description: "Word pops bigger" },
  { value: "glow" as const, label: "Glow", description: "Glowing effect" },
  { value: "outline" as const, label: "Outline", description: "Thicker stroke" },
];

export const ANIMATION_OPTIONS = [
  { value: "none" as const, label: "None" },
  { value: "pop" as const, label: "Pop" },
  { value: "fade" as const, label: "Fade" },
  { value: "slide-up" as const, label: "Slide Up" },
  { value: "bounce" as const, label: "Bounce" },
];

export const TEXT_TRANSFORM_OPTIONS = [
  { value: "none" as const, label: "Aa" },
  { value: "uppercase" as const, label: "AA" },
  { value: "lowercase" as const, label: "aa" },
];
