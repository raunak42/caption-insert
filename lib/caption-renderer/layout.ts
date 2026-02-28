import {
  generateSegments,
  getActiveSegment,
  getActiveWordIndex,
  getActiveWordIndexFromWords,
} from "@/lib/caption-engine";
import { getSegmentAnimationState, getWordPopScale } from "@/lib/caption-renderer/animation";
import type { CaptionSettings, Word } from "@/lib/types";
import type {
  CaptionRenderFrame,
  CaptionRenderLine,
  CaptionRenderWord,
  RenderRect,
  RenderSize,
} from "@/lib/caption-renderer/types";

interface LayoutToken {
  id: string;
  text: string;
  sourceWord: Word;
  sourceWordIndex: number;
  width: number;
  overhangLeft: number;
  overhangRight: number;
}

interface WrapLayoutResult {
  tokensByLine: LayoutToken[][];
  fontSize: number;
  lineHeight: number;
  wordGap: number;
  blockWidth: number;
  blockHeight: number;
  letterSpacing: number;
}

interface CaptionChunk {
  id: string;
  words: Word[];
  start: number;
  end: number;
  activeWordIndex: number;
}

interface IntelligentFitPolicy {
  maxWords: number;
  maxDurationSeconds: number;
  minReadableFont: number;
  maxLines: number;
  maxWidthCoverage: number;
  maxHeightCoverage: number;
  maxAreaCoverage: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function applyTextTransform(text: string, transform: CaptionSettings["style"]["textTransform"]): string {
  if (transform === "uppercase") return text.toUpperCase();
  if (transform === "lowercase") return text.toLowerCase();
  return text;
}

function getCanvasFontFamily(fontFamily: string): string {
  if (typeof window === "undefined") return "sans-serif";
  const match = fontFamily.match(/^var\((--[^)]+)\)$/);
  if (!match) return `${fontFamily}, sans-serif`;

  const value = getComputedStyle(document.body).getPropertyValue(match[1]).trim();
  if (!value) return "sans-serif";
  return `${value}, sans-serif`;
}

function setCanvasFont(ctx: CanvasRenderingContext2D, fontFamily: string, fontSize: number): void {
  ctx.font = `400 ${fontSize}px ${fontFamily}`;
}

function measureTextMetricsWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): { width: number; overhangLeft: number; overhangRight: number } {
  if (!text) {
    return { width: 0, overhangLeft: 0, overhangRight: 0 };
  }

  const metrics = ctx.measureText(text);
  const base = metrics.width;
  const spacingExtra = Math.max(0, text.length - 1) * letterSpacing;
  const overhangLeft = Math.max(0, metrics.actualBoundingBoxLeft ?? 0);
  const overhangRight = Math.max(0, (metrics.actualBoundingBoxRight ?? 0) - metrics.width);

  return {
    width: base + spacingExtra,
    overhangLeft,
    overhangRight,
  };
}

function measureTextWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): number {
  return measureTextMetricsWithLetterSpacing(ctx, text, letterSpacing).width;
}

function getInterWordGap(
  prevToken: LayoutToken | null,
  nextToken: LayoutToken,
  baseGap: number,
  fontSize: number
): number {
  if (!prevToken) return 0;

  // Some fonts (especially italic/impact styles) draw outside advance width.
  // Add enough gap so adjacent glyph overhangs never collide visually.
  const overhangGuard = Math.max(0.75, fontSize * 0.03);
  const overhangGap = prevToken.overhangRight + nextToken.overhangLeft + overhangGuard;
  return Math.max(baseGap, overhangGap);
}

function splitLongToken(
  ctx: CanvasRenderingContext2D,
  token: LayoutToken,
  maxWidth: number,
  letterSpacing: number
): LayoutToken[] {
  if (token.width <= maxWidth) return [token];

  const chunks: LayoutToken[] = [];
  let cursor = 0;
  let chunkIndex = 0;

  while (cursor < token.text.length) {
    let next = cursor;
    let best = cursor;

    while (next < token.text.length) {
      const candidate = token.text.slice(cursor, next + 1);
      const width = measureTextWithLetterSpacing(ctx, candidate, letterSpacing);
      if (width <= maxWidth || best === cursor) {
        best = next + 1;
        next += 1;
      } else {
        break;
      }
    }

    const text = token.text.slice(cursor, best);
    const measured = measureTextMetricsWithLetterSpacing(ctx, text, letterSpacing);
    chunks.push({
      ...token,
      id: `${token.id}-${chunkIndex}`,
      text,
      width: measured.width,
      overhangLeft: measured.overhangLeft,
      overhangRight: measured.overhangRight,
    });

    cursor = best;
    chunkIndex += 1;
  }

  return chunks;
}

export function computeVideoRect(
  containerWidth: number,
  containerHeight: number,
  videoWidth: number,
  videoHeight: number
): RenderRect {
  if (containerWidth <= 0 || containerHeight <= 0 || videoWidth <= 0 || videoHeight <= 0) {
    return { x: 0, y: 0, width: containerWidth, height: containerHeight };
  }

  const containerAspect = containerWidth / containerHeight;
  const videoAspect = videoWidth / videoHeight;

  if (videoAspect > containerAspect) {
    const width = containerWidth;
    const height = width / videoAspect;
    return {
      x: 0,
      y: (containerHeight - height) / 2,
      width,
      height,
    };
  }

  const height = containerHeight;
  const width = height * videoAspect;
  return {
    x: (containerWidth - width) / 2,
    y: 0,
    width,
    height,
  };
}

function wrapAndAutofitText(
  ctx: CanvasRenderingContext2D,
  words: Word[],
  settings: CaptionSettings,
  fontFamily: string,
  maxWidth: number,
  maxHeight: number,
  renderScale: number
): WrapLayoutResult {
  const transformed = words.map((word, sourceWordIndex) => ({
    id: word.id,
    sourceWord: word,
    sourceWordIndex,
    text: applyTextTransform(word.text, settings.style.textTransform),
  }));

  const baseFontSize = Math.max(12 * renderScale, settings.style.fontSize * renderScale);
  const minFontSize = Math.max(10 * renderScale, Math.min(baseFontSize, 16 * renderScale));
  const manualWordSpacing = (settings.style.wordSpacing ?? 0) * renderScale;

  let chosen: WrapLayoutResult | null = null;

  for (let fontSize = Math.round(baseFontSize); fontSize >= Math.round(minFontSize); fontSize -= 1) {
    const letterSpacing = settings.style.letterSpacing * (fontSize / Math.max(1, settings.style.fontSize));
    setCanvasFont(ctx, fontFamily, fontSize);

    const spaceGlyphWidth = measureTextWithLetterSpacing(ctx, " ", letterSpacing);
    const strokeWidthScaled =
      Math.max(0, settings.style.strokeWidth) * (fontSize / Math.max(1, settings.style.fontSize));
    const autoMinGap = Math.max(spaceGlyphWidth, fontSize * 0.22, strokeWidthScaled * 1.5);
    const wordGap = Math.max(autoMinGap, autoMinGap + manualWordSpacing);

    const measuredTokens: LayoutToken[] = transformed.map((item) => ({
      ...item,
      ...measureTextMetricsWithLetterSpacing(ctx, item.text, letterSpacing),
    }));

    const tokensByLine: LayoutToken[][] = [];
    let currentLine: LayoutToken[] = [];
    let currentLineWidth = 0;

    const pushLine = () => {
      if (currentLine.length > 0) {
        tokensByLine.push(currentLine);
        currentLine = [];
        currentLineWidth = 0;
      }
    };

    for (const token of measuredTokens) {
      const pieces = splitLongToken(ctx, token, maxWidth, letterSpacing);

      for (const piece of pieces) {
        const prevToken = currentLine.length > 0 ? currentLine[currentLine.length - 1] : null;
        const extraGap = getInterWordGap(prevToken, piece, wordGap, fontSize);
        const nextWidth = currentLineWidth + extraGap + piece.width;

        if (nextWidth <= maxWidth || currentLine.length === 0) {
          currentLine.push(piece);
          currentLineWidth = nextWidth;
        } else {
          pushLine();
          currentLine.push(piece);
          currentLineWidth = piece.width;
        }
      }
    }
    pushLine();

    const lineHeight = fontSize * 1.3;
    const blockHeight = tokensByLine.length * lineHeight;
    const blockWidth = tokensByLine.reduce((acc, line) => {
      let width = 0;
      line.forEach((token, idx) => {
        const prevToken = idx > 0 ? line[idx - 1] : null;
        if (prevToken) {
          width += getInterWordGap(prevToken, token, wordGap, fontSize);
        }
        width += token.width;
      });
      return Math.max(acc, width);
    }, 0);

    chosen = {
      tokensByLine,
      fontSize,
      lineHeight,
      wordGap,
      blockWidth,
      blockHeight,
      letterSpacing,
    };

    if (blockHeight <= maxHeight && blockWidth <= maxWidth) {
      break;
    }
  }

  if (!chosen) {
    return {
      tokensByLine: [],
      fontSize: baseFontSize,
      lineHeight: baseFontSize * 1.3,
      wordGap: Math.max(0, manualWordSpacing),
      blockWidth: 0,
      blockHeight: 0,
      letterSpacing: settings.style.letterSpacing,
    };
  }

  return chosen;
}

function getIntelligentFitPolicy(
  settings: CaptionSettings,
  renderScale: number
): IntelligentFitPolicy {
  const effectiveScale = Math.max(renderScale, 0.0001);
  const styleFontSize = Math.max(1, settings.style.fontSize * effectiveScale);
  const largeTextFactor = clamp((styleFontSize - 46 * effectiveScale) / (28 * effectiveScale), 0, 1);

  return {
    maxWords: Math.max(3, Math.round(8 - largeTextFactor * 4)),
    maxDurationSeconds: 2.8,
    minReadableFont: Math.max(14 * renderScale, settings.style.fontSize * 0.72 * renderScale),
    maxLines: largeTextFactor >= 0.55 ? 2 : 3,
    maxWidthCoverage: 0.8 - largeTextFactor * 0.16,
    maxHeightCoverage: 0.5 - largeTextFactor * 0.18,
    maxAreaCoverage: 0.28 - largeTextFactor * 0.1,
  };
}

function buildIntelligentFitChunk(params: {
  words: Word[];
  startIndex: number;
  settings: CaptionSettings;
  policy: IntelligentFitPolicy;
  ctx: CanvasRenderingContext2D;
  fontFamily: string;
  safeWidth: number;
  safeHeight: number;
  renderScale: number;
}): { chunk: CaptionChunk; wrapped: WrapLayoutResult } | null {
  const {
    words,
    startIndex,
    settings,
    policy,
    ctx,
    fontFamily,
    safeWidth,
    safeHeight,
    renderScale,
  } = params;

  if (startIndex < 0 || startIndex >= words.length) return null;

  let bestChunkWords: Word[] | null = null;
  let bestWrapped: WrapLayoutResult | null = null;

  const maxEnd = Math.min(words.length - 1, startIndex + policy.maxWords - 1);

  for (let end = startIndex; end <= maxEnd; end++) {
    const candidate = words.slice(startIndex, end + 1);
    if (candidate[candidate.length - 1].end - candidate[0].start > policy.maxDurationSeconds) {
      break;
    }

    const wrapped = wrapAndAutofitText(
      ctx,
      candidate,
      settings,
      fontFamily,
      safeWidth,
      safeHeight,
      renderScale
    );

    const widthCoverage = safeWidth > 0 ? wrapped.blockWidth / safeWidth : 1;
    const heightCoverage = safeHeight > 0 ? wrapped.blockHeight / safeHeight : 1;
    const areaCoverage = widthCoverage * heightCoverage;

    const readable =
      wrapped.fontSize >= policy.minReadableFont &&
      wrapped.tokensByLine.length <= policy.maxLines &&
      widthCoverage <= policy.maxWidthCoverage &&
      heightCoverage <= policy.maxHeightCoverage &&
      areaCoverage <= policy.maxAreaCoverage &&
      wrapped.blockWidth <= safeWidth &&
      wrapped.blockHeight <= safeHeight;

    if (!readable) {
      break;
    }

    bestChunkWords = candidate;
    bestWrapped = wrapped;
  }

  if (!bestChunkWords || !bestWrapped) {
    const fallback = [words[startIndex]];
    return {
      chunk: {
        id: `${fallback[0].id}-fit-0`,
        words: fallback,
        start: fallback[0].start,
        end: fallback[0].end,
        activeWordIndex: 0,
      },
      wrapped: wrapAndAutofitText(
        ctx,
        fallback,
        settings,
        fontFamily,
        safeWidth,
        safeHeight,
        renderScale
      ),
    };
  }

  return {
    chunk: {
      id: `${bestChunkWords[0].id}-fit-${bestChunkWords.length}`,
      words: bestChunkWords,
      start: bestChunkWords[0].start,
      end: bestChunkWords[bestChunkWords.length - 1].end,
      activeWordIndex: 0,
    },
    wrapped: bestWrapped,
  };
}

function selectNonOverlappingIntelligentFitChunk(params: {
  words: Word[];
  currentTime: number;
  policy: IntelligentFitPolicy;
  settings: CaptionSettings;
  ctx: CanvasRenderingContext2D;
  fontFamily: string;
  safeWidth: number;
  safeHeight: number;
  renderScale: number;
}): { chunk: CaptionChunk; wrapped: WrapLayoutResult } | null {
  const {
    words,
    currentTime,
    policy,
    settings,
    ctx,
    fontFamily,
    safeWidth,
    safeHeight,
    renderScale,
  } = params;

  if (words.length === 0) return null;

  let startIndex = 0;
  while (startIndex < words.length) {
    const candidate = buildIntelligentFitChunk({
      words,
      startIndex,
      settings,
      policy,
      ctx,
      fontFamily,
      safeWidth,
      safeHeight,
      renderScale,
    });
    if (!candidate) return null;

    const inChunkTime =
      currentTime >= candidate.chunk.start - 1e-6 && currentTime <= candidate.chunk.end + 1e-6;
    if (inChunkTime) {
      const localActiveIndex = getActiveWordIndexFromWords(candidate.chunk.words, currentTime);
      return {
        chunk: {
          ...candidate.chunk,
          activeWordIndex: Math.max(0, localActiveIndex),
        },
        wrapped: candidate.wrapped,
      };
    }

    const consumed = Math.max(1, candidate.chunk.words.length);
    startIndex += consumed;
  }

  return null;
}

function getActiveChunk(params: {
  words: Word[];
  currentTime: number;
  settings: CaptionSettings;
  ctx: CanvasRenderingContext2D;
  fontFamily: string;
  safeWidth: number;
  safeHeight: number;
  renderScale: number;
}): { chunk: CaptionChunk; wrapped: WrapLayoutResult } | null {
  const {
    words,
    currentTime,
    settings,
    ctx,
    fontFamily,
    safeWidth,
    safeHeight,
    renderScale,
  } = params;

  if (words.length === 0) return null;

  if (settings.wordsPerGroup === 0) {
    const policy = getIntelligentFitPolicy(settings, renderScale);
    return selectNonOverlappingIntelligentFitChunk({
      words,
      currentTime,
      policy,
      settings,
      ctx,
      fontFamily,
      safeWidth,
      safeHeight,
      renderScale,
    });
  }

  const segments = generateSegments(words, settings.wordsPerGroup);
  const activeSegment = getActiveSegment(segments, currentTime);
  if (!activeSegment) return null;

  return {
    chunk: {
      id: activeSegment.id,
      words: activeSegment.words,
      start: activeSegment.start,
      end: activeSegment.end,
      activeWordIndex: getActiveWordIndex(activeSegment, currentTime),
    },
    wrapped: wrapAndAutofitText(
      ctx,
      activeSegment.words,
      settings,
      fontFamily,
      safeWidth,
      safeHeight,
      renderScale
    ),
  };
}

export function clampCaptionPosition(
  desiredPosition: { x: number; y: number },
  captionSize: RenderSize,
  videoRect: RenderRect,
  renderScale: number
): { x: number; y: number } {
  const padding = 8 * Math.max(1, renderScale);

  let minAnchorX = videoRect.x + padding + captionSize.width / 2;
  let maxAnchorX = videoRect.x + videoRect.width - padding - captionSize.width / 2;
  let minAnchorY = videoRect.y + padding + captionSize.height / 2;
  let maxAnchorY = videoRect.y + videoRect.height - padding - captionSize.height / 2;

  if (minAnchorX > maxAnchorX) {
    minAnchorX = videoRect.x + videoRect.width / 2;
    maxAnchorX = minAnchorX;
  }
  if (minAnchorY > maxAnchorY) {
    minAnchorY = videoRect.y + videoRect.height / 2;
    maxAnchorY = minAnchorY;
  }

  const desiredAnchorX = videoRect.x + (desiredPosition.x / 100) * videoRect.width;
  const desiredAnchorY = videoRect.y + (desiredPosition.y / 100) * videoRect.height;

  const clampedAnchorX = clamp(desiredAnchorX, minAnchorX, maxAnchorX);
  const clampedAnchorY = clamp(desiredAnchorY, minAnchorY, maxAnchorY);

  return {
    x: ((clampedAnchorX - videoRect.x) / videoRect.width) * 100,
    y: ((clampedAnchorY - videoRect.y) / videoRect.height) * 100,
  };
}

interface ComputeCaptionFrameInput {
  words: Word[];
  currentTime: number;
  settings: CaptionSettings;
  videoRect: RenderRect;
  videoSize: RenderSize;
  ctx: CanvasRenderingContext2D;
}

export function computeCaptionFrame({
  words,
  currentTime,
  settings,
  videoRect,
  videoSize,
  ctx,
}: ComputeCaptionFrameInput): CaptionRenderFrame | null {
  const renderScale = videoSize.width > 0 ? videoRect.width / videoSize.width : 1;
  const fontFamily = getCanvasFontFamily(settings.style.fontFamily);

  const safeWidth = videoRect.width * 0.9;
  const safeHeight = videoRect.height * 0.7;

  const active = getActiveChunk({
    words,
    currentTime,
    settings,
    ctx,
    fontFamily,
    safeWidth,
    safeHeight,
    renderScale,
  });
  if (!active) return null;

  const { chunk, wrapped } = active;

  const desiredPosition = settings.position;
  const clampedPosition = clampCaptionPosition(
    desiredPosition,
    { width: wrapped.blockWidth, height: wrapped.blockHeight },
    videoRect,
    renderScale
  );

  const anchorX = videoRect.x + (clampedPosition.x / 100) * videoRect.width;
  const anchorY = videoRect.y + (clampedPosition.y / 100) * videoRect.height;

  const bounds: RenderRect = {
    x: anchorX - wrapped.blockWidth / 2,
    y: anchorY - wrapped.blockHeight / 2,
    width: wrapped.blockWidth,
    height: wrapped.blockHeight,
  };

  const lines: CaptionRenderLine[] = [];

  wrapped.tokensByLine.forEach((lineTokens, lineIndex) => {
    const lineWidth = lineTokens.reduce(
      (acc, token, idx) => {
        const prevToken = idx > 0 ? lineTokens[idx - 1] : null;
        const gap = getInterWordGap(prevToken, token, wrapped.wordGap, wrapped.fontSize);
        return acc + gap + token.width;
      },
      0
    );

    const lineX = bounds.x + (wrapped.blockWidth - lineWidth) / 2;
    const lineY = bounds.y + lineIndex * wrapped.lineHeight;
    const baselineY = lineY + wrapped.fontSize;

    let cursorX = lineX;
    const lineWords: CaptionRenderWord[] = [];

    lineTokens.forEach((token, idx) => {
      const prevToken = idx > 0 ? lineTokens[idx - 1] : null;
      cursorX += getInterWordGap(prevToken, token, wrapped.wordGap, wrapped.fontSize);

      const isActive = token.sourceWordIndex === chunk.activeWordIndex;
      let scale = 1;
      if (isActive && settings.highlight.enabled && settings.highlight.type === "scale") {
        scale = settings.highlight.scale * getWordPopScale(currentTime - token.sourceWord.start);
      }

      const word: CaptionRenderWord = {
        id: token.id,
        text: token.text,
        sourceWordIndex: token.sourceWordIndex,
        start: token.sourceWord.start,
        end: token.sourceWord.end,
        x: cursorX,
        y: lineY,
        width: token.width,
        height: wrapped.lineHeight,
        baselineY,
        lineIndex,
        isActive,
        scale,
      };

      lineWords.push(word);
      cursorX += token.width;
    });

    lines.push({
      index: lineIndex,
      x: lineX,
      y: lineY,
      width: lineWidth,
      height: wrapped.lineHeight,
      baselineY,
      words: lineWords,
    });
  });

  const segmentAnimation = getSegmentAnimationState(
    settings.style.animation,
    currentTime - chunk.start,
    renderScale
  );

  return {
    segmentId: chunk.id,
    segmentStart: chunk.start,
    segmentEnd: chunk.end,
    videoRect,
    bounds,
    anchor: { x: anchorX, y: anchorY },
    clampedPosition,
    fontFamily,
    fontSize: wrapped.fontSize,
    letterSpacing: wrapped.letterSpacing,
    wordGap: wrapped.wordGap,
    lineHeight: wrapped.lineHeight,
    opacity: segmentAnimation.opacity,
    segmentScale: segmentAnimation.scale,
    segmentTranslateY: segmentAnimation.translateY,
    activeWordIndex: chunk.activeWordIndex,
    lines,
    style: settings.style,
    highlight: settings.highlight,
    settings,
  };
}
