"use client";

import { useStore } from "@/lib/store";
import { HIGHLIGHT_TYPE_OPTIONS } from "@/lib/constants";
import { ColorPicker } from "@/components/ui/color-picker";
import { Slider } from "@/components/ui/slider";

function parseColorToRgb(color: string): { r: number; g: number; b: number } | null {
  const value = color.trim();

  const hex3 = /^#([0-9a-fA-F]{3})$/;
  const hex6 = /^#([0-9a-fA-F]{6})$/;
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i;
  const rgba =
    /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*([0-9]*\.?[0-9]+)\s*\)$/i;

  const mHex3 = value.match(hex3);
  if (mHex3) {
    const [r, g, b] = mHex3[1].split("").map((v) => parseInt(v + v, 16));
    return { r, g, b };
  }

  const mHex6 = value.match(hex6);
  if (mHex6) {
    const hex = mHex6[1];
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  const mRgb = value.match(rgb);
  if (mRgb) {
    return {
      r: Math.max(0, Math.min(255, Number(mRgb[1]))),
      g: Math.max(0, Math.min(255, Number(mRgb[2]))),
      b: Math.max(0, Math.min(255, Number(mRgb[3]))),
    };
  }

  const mRgba = value.match(rgba);
  if (mRgba) {
    return {
      r: Math.max(0, Math.min(255, Number(mRgba[1]))),
      g: Math.max(0, Math.min(255, Number(mRgba[2]))),
      b: Math.max(0, Math.min(255, Number(mRgba[3]))),
    };
  }

  return null;
}

function isBlackishText(color: string): boolean {
  const rgb = parseColorToRgb(color);
  if (!rgb) return false;
  const luminance = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  return luminance <= 40;
}

export function HighlightControls() {
  const highlight = useStore((s) => s.settings.highlight);
  const styleColor = useStore((s) => s.settings.style.color);
  const updateHighlight = useStore((s) => s.updateHighlight);
  const effectiveHighlightTextColor =
    highlight.type === "background" || highlight.type === "color"
      ? highlight.color
      : styleColor;
  const blackTextWithHighlightShadow =
    highlight.enabled && highlight.shadowEnabled && isBlackishText(effectiveHighlightTextColor);

  return (
    <div className="space-y-3">
      {/* Toggle */}
      <label className="flex items-center gap-3 cursor-pointer">
        <button
          onClick={() => updateHighlight({ enabled: !highlight.enabled })}
          className={`
            relative w-10 h-5 rounded-full transition-colors cursor-pointer
            ${highlight.enabled ? "bg-white" : "bg-[var(--border)]"}
          `}
        >
          <div
            className={`
              absolute top-0.5 w-4 h-4 rounded-full transition-transform
              ${highlight.enabled
                ? "translate-x-5 bg-black"
                : "translate-x-0.5 bg-[var(--muted-foreground)]"
              }
            `}
          />
        </button>
        <span className="text-sm">
          {highlight.enabled ? "On" : "Off"}
        </span>
      </label>

      {highlight.enabled && (
        <>
          {/* Type selector */}
          <div className="flex flex-wrap gap-1">
            {HIGHLIGHT_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => updateHighlight({ type: opt.value })}
                className={`
                  py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer
                  ${highlight.type === opt.value
                    ? "bg-white text-black"
                    : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                  }
                `}
                title={opt.description}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Type-specific controls */}
          {highlight.type === "background" && (
            <div className="space-y-2">
              <ColorPicker
                label="Background"
                value={highlight.backgroundColor}
                onChange={(v) => updateHighlight({ backgroundColor: v })}
              />
              <ColorPicker
                label="Text"
                value={highlight.color}
                onChange={(v) => updateHighlight({ color: v })}
              />
            </div>
          )}

          {highlight.type === "color" && (
            <ColorPicker
              label="Highlight color"
              value={highlight.color}
              onChange={(v) => updateHighlight({ color: v })}
            />
          )}

          {highlight.type === "scale" && (
            <Slider
              label="Scale"
              value={highlight.scale}
              min={1.0}
              max={1.5}
              step={0.05}
              valueSuffix="x"
              onChange={(v) => updateHighlight({ scale: v })}
            />
          )}

          {highlight.type === "glow" && (
            <ColorPicker
              label="Glow color"
              value={highlight.color}
              onChange={(v) => updateHighlight({ color: v })}
            />
          )}

          {highlight.type === "outline" && (
            <ColorPicker
              label="Outline color"
              value={highlight.color}
              onChange={(v) => updateHighlight({ color: v })}
            />
          )}

          <div className="space-y-2 border-t border-[var(--border)] pt-2">
            <div className="text-xs text-[var(--muted-foreground)] uppercase tracking-wide">Highlight Text Shadow</div>
            <div className="flex gap-1">
              <button
                onClick={() => updateHighlight({ shadowEnabled: true })}
                className={`
                  flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer
                  ${highlight.shadowEnabled
                    ? "bg-white text-black"
                    : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                  }
                `}
              >
                On
              </button>
              <button
                onClick={() => updateHighlight({ shadowEnabled: false })}
                className={`
                  flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer
                  ${!highlight.shadowEnabled
                    ? "bg-white text-black"
                    : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                  }
                `}
              >
                Off
              </button>
            </div>
          </div>

          {blackTextWithHighlightShadow ? (
            <div className="rounded-md border border-amber-300/50 bg-amber-100/10 px-2.5 py-2 text-xs text-amber-200">
              Black highlight text usually looks cleaner with shadow off.
              <button
                onClick={() => updateHighlight({ shadowEnabled: false })}
                className="ml-2 underline cursor-pointer"
              >
                Turn Off
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
