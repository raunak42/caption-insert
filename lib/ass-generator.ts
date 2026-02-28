import type { Word, CaptionSegment, CaptionSettings } from "./types";
import { formatASSTime, hexToASS } from "./utils";

/**
 * Get the ASS-compatible font name from a CSS font-family value.
 * Strips var() wrapper and -- prefix.
 */
function getASSFontName(fontFamily: string): string {
  // Map CSS variable font families to their actual font names
  const fontMap: Record<string, string> = {
    "var(--font-bangers)": "Bangers",
    "var(--font-bungee)": "Bungee",
    "var(--font-permanent-marker)": "Permanent Marker",
    "var(--font-russo-one)": "Russo One",
    "var(--font-fredoka)": "Fredoka",
    "var(--font-righteous)": "Righteous",
    "var(--font-lilita-one)": "Lilita One",
    "var(--font-black-ops-one)": "Black Ops One",
  };

  return fontMap[fontFamily] || "Arial";
}

/**
 * Generate ASS subtitle file content from caption data.
 */
export function generateASS(
  _words: Word[],
  segments: CaptionSegment[],
  settings: CaptionSettings,
  videoWidth: number,
  videoHeight: number
): string {
  const { style, highlight, position } = settings;

  // Convert colors to ASS format
  const primaryColor = style.color.startsWith("#")
    ? hexToASS(style.color)
    : "&H00FFFFFF&";
  const outlineColor = style.strokeColor.startsWith("#")
    ? hexToASS(style.strokeColor)
    : "&H00000000&";
  const shadowColor = style.shadowColor.startsWith("#")
    ? hexToASS(style.shadowColor)
    : "&H80000000&";

  // Position in pixels
  const posX = Math.round((position.x / 100) * videoWidth);
  const posY = Math.round((position.y / 100) * videoHeight);

  const fontName = getASSFontName(style.fontFamily);
  const textTransformUpper = style.textTransform === "uppercase";
  const textTransformLower = style.textTransform === "lowercase";

  // ASS alignment: 5 = center middle (we'll use \pos for exact positioning)
  const alignment = 5;

  let ass = `[Script Info]
Title: Caption Studio Export
ScriptType: v4.00+
PlayResX: ${videoWidth}
PlayResY: ${videoHeight}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${style.fontSize},${primaryColor},${primaryColor},${outlineColor},${shadowColor},0,0,0,0,100,100,${style.letterSpacing},0,1,${style.strokeWidth},${style.shadowEnabled && style.shadowBlur > 0 ? Math.min(style.shadowBlur / 3, 4) : 0},${alignment},10,10,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  for (const segment of segments) {
    const start = formatASSTime(segment.start);
    const end = formatASSTime(segment.end);

    let text = `{\\pos(${posX},${posY})}`;

    if (highlight.enabled && highlight.type === "color") {
      // Build text with per-word color changes based on timing
      const highlightColor = highlight.color.startsWith("#")
        ? hexToASS(highlight.color)
        : "&H000000FF&";

      for (let i = 0; i < segment.words.length; i++) {
        const word = segment.words[i];
        const wordDuration = Math.round((word.end - word.start) * 100);
        const wordText = applyTransform(word.text, textTransformUpper, textTransformLower);
        text += `{\\kf${wordDuration}\\1c${highlightColor}}${wordText} `;
      }
    } else if (highlight.enabled && highlight.type === "background") {
      // Use \3c (outline color) as visual background effect
      const highlightBg = highlight.backgroundColor.startsWith("#")
        ? hexToASS(highlight.backgroundColor)
        : "&H0000FFFF&";

      for (let i = 0; i < segment.words.length; i++) {
        const word = segment.words[i];
        const wordDuration = Math.round((word.end - word.start) * 100);
        const wordText = applyTransform(word.text, textTransformUpper, textTransformLower);
        text += `{\\kf${wordDuration}\\3c${highlightBg}}${wordText} `;
      }
    } else {
      // No word-level highlighting — simple text
      const segText = applyTransform(segment.text, textTransformUpper, textTransformLower);
      text += segText;
    }

    ass += `Dialogue: 0,${start},${end},Default,,0,0,0,,${text.trim()}\n`;
  }

  return ass;
}

function applyTransform(
  text: string,
  upper: boolean,
  lower: boolean
): string {
  if (upper) return text.toUpperCase();
  if (lower) return text.toLowerCase();
  return text;
}
