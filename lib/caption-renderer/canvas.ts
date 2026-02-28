import type { CaptionRenderFrame, CaptionRenderWord } from "@/lib/caption-renderer/types";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawTextWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  mode: "fill" | "stroke"
): void {
  if (!text) return;
  if (letterSpacing === 0) {
    if (mode === "fill") ctx.fillText(text, x, y);
    else ctx.strokeText(text, x, y);
    return;
  }

  let cursorX = x;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (mode === "fill") ctx.fillText(char, cursorX, y);
    else ctx.strokeText(char, cursorX, y);
    cursorX += ctx.measureText(char).width + letterSpacing;
  }
}

interface WordDrawStyle {
  fill: string;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowX: number;
  shadowY: number;
  shadowBlur: number;
  boxEnabled: boolean;
  boxColor: string;
}

function getWordDrawStyle(frame: CaptionRenderFrame, word: CaptionRenderWord): WordDrawStyle {
  const style = frame.style;
  const highlight = frame.highlight;

  let drawStyle: WordDrawStyle = {
    fill: style.color,
    strokeColor: style.strokeColor,
    strokeWidth: style.strokeWidth,
    shadowColor: style.shadowEnabled ? style.shadowColor : "transparent",
    shadowX: style.shadowEnabled ? style.shadowOffsetX : 0,
    shadowY: style.shadowEnabled ? style.shadowOffsetY : 0,
    shadowBlur: style.shadowEnabled ? style.shadowBlur : 0,
    boxEnabled: false,
    boxColor: "transparent",
  };

  if (word.isActive && highlight.enabled) {
    if (!highlight.shadowEnabled) {
      drawStyle = {
        ...drawStyle,
        shadowColor: "transparent",
        shadowX: 0,
        shadowY: 0,
        shadowBlur: 0,
      };
    }

    switch (highlight.type) {
      case "background":
        drawStyle = {
          ...drawStyle,
          fill: highlight.color,
          boxEnabled: true,
          boxColor: highlight.backgroundColor,
        };
        break;
      case "color":
        drawStyle = { ...drawStyle, fill: highlight.color };
        break;
      case "outline":
        drawStyle = {
          ...drawStyle,
          strokeColor: highlight.color,
          strokeWidth: Math.max(drawStyle.strokeWidth, 3),
        };
        break;
      case "glow":
        if (highlight.shadowEnabled) {
          drawStyle = {
            ...drawStyle,
            shadowColor: highlight.color,
            shadowX: 0,
            shadowY: 0,
            shadowBlur: Math.max(drawStyle.shadowBlur, 20),
          };
        }
        break;
      case "scale":
        drawStyle = { ...drawStyle };
        break;
    }
  }

  return drawStyle;
}

export function drawCaptionFrame(ctx: CanvasRenderingContext2D, frame: CaptionRenderFrame): void {
  ctx.save();
  ctx.font = `400 ${frame.fontSize}px ${frame.fontFamily}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  ctx.globalAlpha = frame.opacity;
  ctx.translate(frame.anchor.x, frame.anchor.y + frame.segmentTranslateY);
  ctx.scale(frame.segmentScale, frame.segmentScale);
  ctx.translate(-frame.anchor.x, -frame.anchor.y);

  const renderScale = frame.style.fontSize > 0 ? frame.fontSize / frame.style.fontSize : 1;

  // Pass 1: draw highlight backgrounds first so they always sit behind all text.
  for (const line of frame.lines) {
    for (let wordIndex = 0; wordIndex < line.words.length; wordIndex++) {
      const word = line.words[wordIndex];
      const drawStyle = getWordDrawStyle(frame, word);

      if (drawStyle.boxEnabled) {
        const basePadX = 8 * renderScale;
        const padY = 2 * renderScale;
        const edgeGuard = 1 * renderScale;
        const prevWord = wordIndex > 0 ? line.words[wordIndex - 1] : null;
        const nextWord = wordIndex < line.words.length - 1 ? line.words[wordIndex + 1] : null;
        const leftGap = prevWord ? Math.max(0, word.x - (prevWord.x + prevWord.width)) : Number.POSITIVE_INFINITY;
        const rightGap = nextWord
          ? Math.max(0, nextWord.x - (word.x + word.width))
          : Number.POSITIVE_INFINITY;
        const maxLeftPad = Number.isFinite(leftGap) ? Math.max(0, leftGap - edgeGuard) : basePadX;
        const maxRightPad = Number.isFinite(rightGap) ? Math.max(0, rightGap - edgeGuard) : basePadX;
        const leftPad = Math.min(basePadX, maxLeftPad);
        const rightPad = Math.min(basePadX, maxRightPad);
        ctx.save();
        ctx.fillStyle = drawStyle.boxColor;
        drawRoundedRect(
          ctx,
          word.x - leftPad,
          word.y - padY,
          word.width + leftPad + rightPad,
          word.height + padY * 2,
          4 * renderScale
        );
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Pass 2: draw all text (stroke/fill) on top of highlight backgrounds.
  for (const line of frame.lines) {
    for (let wordIndex = 0; wordIndex < line.words.length; wordIndex++) {
      const word = line.words[wordIndex];
      const drawStyle = getWordDrawStyle(frame, word);
      ctx.save();

      let effectiveScale = word.scale;
      if (effectiveScale > 1) {
        // Prevent scaled active words from visually colliding with neighboring words.
        const prevWord = wordIndex > 0 ? line.words[wordIndex - 1] : null;
        const nextWord = wordIndex < line.words.length - 1 ? line.words[wordIndex + 1] : null;
        const leftGap = prevWord ? Math.max(0, word.x - (prevWord.x + prevWord.width)) : Number.POSITIVE_INFINITY;
        const rightGap = nextWord
          ? Math.max(0, nextWord.x - (word.x + word.width))
          : Number.POSITIVE_INFINITY;
        const gapGuard = 1 * renderScale;
        const maxInset = Math.max(
          0,
          Math.min(
            Number.isFinite(leftGap) ? leftGap : Number.POSITIVE_INFINITY,
            Number.isFinite(rightGap) ? rightGap : Number.POSITIVE_INFINITY
          ) - gapGuard
        );
        if (word.width > 0 && Number.isFinite(maxInset)) {
          const maxScaleFromGap = 1 + (2 * maxInset) / word.width;
          effectiveScale = Math.min(effectiveScale, maxScaleFromGap);
        }
      }

      if (effectiveScale !== 1) {
        const cx = word.x + word.width / 2;
        const cy = word.y + word.height / 2;
        ctx.translate(cx, cy);
        ctx.scale(effectiveScale, effectiveScale);
        ctx.translate(-cx, -cy);
      }

      ctx.shadowColor = drawStyle.shadowColor;
      ctx.shadowOffsetX = drawStyle.shadowX * renderScale;
      ctx.shadowOffsetY = drawStyle.shadowY * renderScale;
      ctx.shadowBlur = drawStyle.shadowBlur * renderScale;

      if (drawStyle.strokeWidth > 0) {
        ctx.lineJoin = "round";
        ctx.lineWidth = drawStyle.strokeWidth * renderScale;
        ctx.strokeStyle = drawStyle.strokeColor;
        drawTextWithLetterSpacing(ctx, word.text, word.x, word.baselineY, frame.letterSpacing, "stroke");
      }

      ctx.fillStyle = drawStyle.fill;
      drawTextWithLetterSpacing(ctx, word.text, word.x, word.baselineY, frame.letterSpacing, "fill");

      ctx.restore();
    }
  }

  ctx.restore();
}
