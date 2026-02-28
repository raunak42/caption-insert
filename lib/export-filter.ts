import type { CaptionSegment, CaptionSettings } from "./types";

/**
 * @deprecated Kept as fallback from the legacy ffmpeg drawtext export path.
 * The primary export path now uses shared canvas rendering for preview/export parity.
 */

/**
 * Escape text for ffmpeg drawtext filter.
 * Must escape filter delimiters and drawtext special chars.
 */
function escapeDrawtext(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\\/g, "\\\\\\\\")
    .replace(/'/g, "\u2019") // Replace with unicode right single quote
    .replace(/,/g, "\\,")
    .replace(/:/g, "\\:")
    .replace(/;/g, "\\;")
    .replace(/%/g, "%%");
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Convert CSS color to ffmpeg drawtext format.
 * Supports #RRGGBB, #RRGGBBAA, rgb(), rgba().
 */
function toFFmpegColor(input: string, fallback: string): string {
  const color = input.trim();

  const hex6 = /^#([0-9a-fA-F]{6})$/;
  const hex8 = /^#([0-9a-fA-F]{8})$/;
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i;
  const rgba =
    /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*([0-9]*\.?[0-9]+)\s*\)$/i;

  const mHex6 = color.match(hex6);
  if (mHex6) return `0x${mHex6[1].toUpperCase()}`;

  const mHex8 = color.match(hex8);
  if (mHex8) {
    const value = mHex8[1].toUpperCase();
    const rgbHex = value.slice(0, 6);
    const aHex = value.slice(6, 8);
    const alpha = clamp(parseInt(aHex, 16) / 255, 0, 1);
    return `0x${rgbHex}@${alpha.toFixed(3)}`;
  }

  const mRgb = color.match(rgb);
  if (mRgb) {
    const r = clamp(Number(mRgb[1]), 0, 255);
    const g = clamp(Number(mRgb[2]), 0, 255);
    const b = clamp(Number(mRgb[3]), 0, 255);
    const rgbHex = [r, g, b]
      .map((n) => n.toString(16).padStart(2, "0").toUpperCase())
      .join("");
    return `0x${rgbHex}`;
  }

  const mRgba = color.match(rgba);
  if (mRgba) {
    const r = clamp(Number(mRgba[1]), 0, 255);
    const g = clamp(Number(mRgba[2]), 0, 255);
    const b = clamp(Number(mRgba[3]), 0, 255);
    const a = clamp(Number(mRgba[4]), 0, 1);
    const rgbHex = [r, g, b]
      .map((n) => n.toString(16).padStart(2, "0").toUpperCase())
      .join("");
    return `0x${rgbHex}@${a.toFixed(3)}`;
  }

  return fallback;
}

/**
 * Generate an ffmpeg filter graph using drawtext filters.
 * Kept intentionally simple for better compatibility with ffmpeg.wasm.
 */
export function generateDrawtextFilter(
  segments: CaptionSegment[],
  settings: CaptionSettings,
  videoWidth: number,
  videoHeight: number,
  fontFile: string = "font.ttf"
): string {
  const { style, position } = settings;

  // Calculate position in pixels
  const posX = Math.round((position.x / 100) * videoWidth);
  const posY = Math.round((position.y / 100) * videoHeight);

  const baseFontColor = toFFmpegColor(style.color, "white");
  const baseBorderColor = toFFmpegColor(style.strokeColor, "black");
  const baseShadowColor = style.shadowEnabled
    ? toFFmpegColor(style.shadowColor, "black@0.5")
    : "black@0";
  const fontSize = Math.max(12, Math.round(style.fontSize));
  const baseBorderWidth = Math.max(0, Math.round(style.strokeWidth));
  const baseShadowX = style.shadowEnabled ? Math.round(style.shadowOffsetX) : 0;
  const baseShadowY = style.shadowEnabled ? Math.round(style.shadowOffsetY) : 0;

  const filters: string[] = [];

  // Keep the graph bounded for wasm reliability on long transcripts.
  const maxSegments = 600;
  for (const segment of segments.slice(0, maxSegments)) {
    // Apply text transform
    let text = segment.text;
    if (style.textTransform === "uppercase") text = text.toUpperCase();
    else if (style.textTransform === "lowercase") text = text.toLowerCase();

    const escaped = escapeDrawtext(text).trim();
    if (!escaped) continue;

    let segFontColor = baseFontColor;
    let segBorderColor = baseBorderColor;
    let segBorderWidth = baseBorderWidth;
    let segShadowColor = baseShadowColor;
    let segShadowX = baseShadowX;
    let segShadowY = baseShadowY;
    let segFontSize = fontSize;
    let box = false;
    let boxColor = "";

    if (settings.highlight.enabled) {
      if (settings.highlight.type === "background") {
        box = true;
        boxColor = toFFmpegColor(settings.highlight.backgroundColor, "0x000000@0.6");
        segFontColor = toFFmpegColor(settings.highlight.color, segFontColor);
      } else if (settings.highlight.type === "color") {
        segFontColor = toFFmpegColor(settings.highlight.color, segFontColor);
      } else if (settings.highlight.type === "outline") {
        segBorderColor = toFFmpegColor(settings.highlight.color, segBorderColor);
        segBorderWidth = Math.max(segBorderWidth, baseBorderWidth + 2);
      } else if (settings.highlight.type === "glow") {
        segShadowColor = toFFmpegColor(settings.highlight.color, segShadowColor);
        segShadowX = 0;
        segShadowY = 0;
      } else if (settings.highlight.type === "scale") {
        segFontSize = Math.max(12, Math.round(fontSize * clamp(settings.highlight.scale, 1, 2)));
      }
    }

    // Build a conservative drawtext filter for this segment.
    const parts = [
      `text='${escaped}'`,
      `fontfile=${fontFile}`,
      `fontsize=${segFontSize}`,
      `fontcolor=${segFontColor}`,
      `x=${posX}-(text_w/2)`,
      `y=${posY}-(text_h/2)`,
      `borderw=${segBorderWidth}`,
      `bordercolor=${segBorderColor}`,
      `shadowx=${segShadowX}`,
      `shadowy=${segShadowY}`,
      `shadowcolor=${segShadowColor}`,
      ...(box ? ["box=1", `boxcolor=${boxColor}`, "boxborderw=6"] : []),
      "fix_bounds=1",
      `enable=between(t\\,${segment.start.toFixed(3)}\\,${segment.end.toFixed(3)})`,
    ];

    filters.push(`drawtext=${parts.join(":")}`);
  }

  return filters.length > 0 ? filters.join(",") : "null";
}
