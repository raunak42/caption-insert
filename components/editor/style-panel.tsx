"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { StylePresetSelector } from "./style-preset-selector";
import { FontSelector } from "./font-selector";
import { HighlightControls } from "./highlight-controls";
import { WordGroupingControl } from "./word-grouping-control";
import { Slider } from "@/components/ui/slider";
import { ColorPicker } from "@/components/ui/color-picker";
import {
  ANIMATION_OPTIONS,
  TEXT_TRANSFORM_OPTIONS,
} from "@/lib/constants";

type SectionKey =
  | "presets"
  | "font"
  | "size"
  | "colors"
  | "shadow"
  | "transform"
  | "animation"
  | "highlight"
  | "grouping"
  | "letterSpacing"
  | "wordGap";

const DEFAULT_SECTION_OPEN_STATE: Record<SectionKey, boolean> = {
  presets: false,
  font: true,
  size: false,
  colors: false,
  shadow: false,
  transform: false,
  animation: false,
  highlight: false,
  grouping: false,
  letterSpacing: false,
  wordGap: false,
};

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

function CollapsibleSection({
  title,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-[var(--border)]">
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 flex items-center justify-between text-left cursor-pointer"
      >
        <h3 className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
          {title}
        </h3>
        <span
          className={`text-[var(--muted-foreground)] text-xs transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          ▼
        </span>
      </button>

      {isOpen ? <div className="px-4 pb-4">{children}</div> : null}
    </section>
  );
}

export function StylePanel() {
  const settings = useStore((s) => s.settings);
  const updateStyle = useStore((s) => s.updateStyle);
  const blackTextWithShadow = isBlackishText(settings.style.color) && settings.style.shadowEnabled;
  const [sectionOpen, setSectionOpen] =
    useState<Record<SectionKey, boolean>>(DEFAULT_SECTION_OPEN_STATE);

  const toggleSection = (key: SectionKey) => {
    setSectionOpen((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className="flex flex-col">
      <CollapsibleSection
        title="Font"
        isOpen={sectionOpen.font}
        onToggle={() => toggleSection("font")}
      >
        <FontSelector />
      </CollapsibleSection>

      <CollapsibleSection
        title="Style Presets"
        isOpen={sectionOpen.presets}
        onToggle={() => toggleSection("presets")}
      >
        <StylePresetSelector />
      </CollapsibleSection>

      <CollapsibleSection
        title="Size"
        isOpen={sectionOpen.size}
        onToggle={() => toggleSection("size")}
      >
        <Slider
          value={settings.style.fontSize}
          min={24}
          max={120}
          step={2}
          valueSuffix="px"
          onChange={(v) => updateStyle({ fontSize: v })}
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="Colors"
        isOpen={sectionOpen.colors}
        onToggle={() => toggleSection("colors")}
      >
        <div className="space-y-3">
          <ColorPicker
            label="Text"
            value={settings.style.color}
            onChange={(v) => updateStyle({ color: v })}
          />
          <ColorPicker
            label="Stroke"
            value={settings.style.strokeColor}
            onChange={(v) => updateStyle({ strokeColor: v })}
          />
          <Slider
            label="Stroke Width"
            value={settings.style.strokeWidth}
            min={0}
            max={8}
            step={0.5}
            valueSuffix="px"
            onChange={(v) => updateStyle({ strokeWidth: v })}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Shadow"
        isOpen={sectionOpen.shadow}
        onToggle={() => toggleSection("shadow")}
      >
        <div className="space-y-3">
          <div className="flex gap-1">
            <button
              onClick={() => updateStyle({ shadowEnabled: true })}
              className={`
                flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer
                ${settings.style.shadowEnabled
                  ? "bg-white text-black"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                }
              `}
            >
              On
            </button>
            <button
              onClick={() => updateStyle({ shadowEnabled: false })}
              className={`
                flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer
                ${!settings.style.shadowEnabled
                  ? "bg-white text-black"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                }
              `}
            >
              Off
            </button>
          </div>

          {blackTextWithShadow ? (
            <div className="rounded-md border border-amber-300/50 bg-amber-100/10 px-2.5 py-2 text-xs text-amber-200">
              Black text usually looks cleaner with shadow off.
              <button
                onClick={() => updateStyle({ shadowEnabled: false })}
                className="ml-2 underline cursor-pointer"
              >
                Turn Off
              </button>
            </div>
          ) : null}

          <div className={`space-y-3 ${settings.style.shadowEnabled ? "" : "opacity-60 pointer-events-none"}`}>
            <ColorPicker
              label="Color"
              value={settings.style.shadowColor.startsWith("rgba") ? "#000000" : settings.style.shadowColor}
              onChange={(v) => updateStyle({ shadowColor: v })}
            />
            <Slider
              label="Offset X"
              value={settings.style.shadowOffsetX}
              min={-10}
              max={10}
              step={1}
              valueSuffix="px"
              disabled={!settings.style.shadowEnabled}
              onChange={(v) => updateStyle({ shadowOffsetX: v })}
            />
            <Slider
              label="Offset Y"
              value={settings.style.shadowOffsetY}
              min={-10}
              max={10}
              step={1}
              valueSuffix="px"
              disabled={!settings.style.shadowEnabled}
              onChange={(v) => updateStyle({ shadowOffsetY: v })}
            />
            <Slider
              label="Blur"
              value={settings.style.shadowBlur}
              min={0}
              max={30}
              step={1}
              valueSuffix="px"
              disabled={!settings.style.shadowEnabled}
              onChange={(v) => updateStyle({ shadowBlur: v })}
            />
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Transform"
        isOpen={sectionOpen.transform}
        onToggle={() => toggleSection("transform")}
      >
        <div className="flex gap-1">
          {TEXT_TRANSFORM_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateStyle({ textTransform: opt.value })}
              className={`
                flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer
                ${settings.style.textTransform === opt.value
                  ? "bg-white text-black"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                }
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Animation"
        isOpen={sectionOpen.animation}
        onToggle={() => toggleSection("animation")}
      >
        <div className="flex flex-wrap gap-1">
          {ANIMATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateStyle({ animation: opt.value })}
              className={`
                py-1.5 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer
                ${settings.style.animation === opt.value
                  ? "bg-white text-black"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
                }
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Word Highlight"
        isOpen={sectionOpen.highlight}
        onToggle={() => toggleSection("highlight")}
      >
        <HighlightControls />
      </CollapsibleSection>

      <CollapsibleSection
        title="Words per Caption"
        isOpen={sectionOpen.grouping}
        onToggle={() => toggleSection("grouping")}
      >
        <WordGroupingControl />
      </CollapsibleSection>

      <CollapsibleSection
        title="Letter Spacing"
        isOpen={sectionOpen.letterSpacing}
        onToggle={() => toggleSection("letterSpacing")}
      >
        <Slider
          value={settings.style.letterSpacing}
          min={0}
          max={10}
          step={0.5}
          valueSuffix="px"
          onChange={(v) => updateStyle({ letterSpacing: v })}
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="Word Gap"
        isOpen={sectionOpen.wordGap}
        onToggle={() => toggleSection("wordGap")}
      >
        <Slider
          label="Word Gap (adds to auto spacing)"
          value={settings.style.wordSpacing}
          min={0}
          max={16}
          step={0.5}
          valueSuffix="px"
          onChange={(v) => updateStyle({ wordSpacing: v })}
        />
      </CollapsibleSection>
    </div>
  );
}
