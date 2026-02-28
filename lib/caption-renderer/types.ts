import type { CaptionSettings, HighlightStyle, CaptionStyle } from "@/lib/types";

export interface RenderRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RenderSize {
  width: number;
  height: number;
}

export interface CaptionRenderWord {
  id: string;
  text: string;
  sourceWordIndex: number;
  start: number;
  end: number;
  x: number;
  y: number;
  width: number;
  height: number;
  baselineY: number;
  lineIndex: number;
  isActive: boolean;
  scale: number;
}

export interface CaptionRenderLine {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  baselineY: number;
  words: CaptionRenderWord[];
}

export interface CaptionRenderFrame {
  segmentId: string;
  segmentStart: number;
  segmentEnd: number;
  videoRect: RenderRect;
  bounds: RenderRect;
  anchor: { x: number; y: number };
  clampedPosition: { x: number; y: number };
  fontFamily: string;
  fontSize: number;
  letterSpacing: number;
  wordGap: number;
  lineHeight: number;
  opacity: number;
  segmentScale: number;
  segmentTranslateY: number;
  activeWordIndex: number;
  lines: CaptionRenderLine[];
  style: CaptionStyle;
  highlight: HighlightStyle;
  settings: CaptionSettings;
}
