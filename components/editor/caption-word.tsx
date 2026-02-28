"use client";

import { CSSProperties, memo } from "react";
import type { HighlightStyle } from "@/lib/types";

interface CaptionWordProps {
  text: string;
  isActive: boolean;
  highlight: HighlightStyle;
}

export const CaptionWord = memo(function CaptionWord({
  text,
  isActive,
  highlight,
}: CaptionWordProps) {
  const style: CSSProperties = {};
  let className = "inline-block transition-all duration-100 ";

  if (isActive && highlight.enabled) {
    switch (highlight.type) {
      case "background":
        style.backgroundColor = highlight.backgroundColor;
        style.color = highlight.color;
        style.padding = "2px 8px";
        style.borderRadius = "4px";
        style.margin = "0 1px";
        break;
      case "color":
        style.color = highlight.color;
        break;
      case "scale":
        style.transform = `scale(${highlight.scale})`;
        style.display = "inline-block";
        className += "animate-word-pop ";
        break;
      case "glow":
        style.textShadow = `0 0 20px ${highlight.color}, 0 0 40px ${highlight.color}, 0 0 60px ${highlight.color}`;
        break;
      case "outline":
        style.WebkitTextStroke = `3px ${highlight.color}`;
        break;
    }
  }

  return (
    <span className={className} style={style}>
      {text}{" "}
    </span>
  );
});
