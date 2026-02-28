"use client";

import { useStore } from "@/lib/store";
import { STYLE_PRESETS } from "@/lib/constants";

export function StylePresetSelector() {
  const currentStyleId = useStore((s) => s.settings.style.id);
  const applyPreset = useStore((s) => s.applyPreset);

  return (
    <div className="grid grid-cols-2 gap-2">
      {STYLE_PRESETS.map((preset) => {
        const isActive = currentStyleId === preset.id;

        return (
          <button
            key={preset.id}
            onClick={() => applyPreset(preset.id)}
            className={`
              relative rounded-lg p-3 text-left transition-all cursor-pointer
              border overflow-hidden
              ${isActive
                ? "border-white bg-white/10"
                : "border-[var(--border)] bg-[var(--muted)] hover:border-[var(--border-hover)]"
              }
            `}
          >
            {/* Preview text */}
            <div
              className="text-lg leading-tight truncate"
              style={{
                fontFamily: preset.style.fontFamily,
                color: preset.style.color,
                WebkitTextStroke:
                  preset.style.strokeWidth > 0
                    ? `${preset.style.strokeWidth * 0.5}px ${preset.style.strokeColor}`
                    : undefined,
                textShadow:
                  preset.style.shadowEnabled &&
                  (preset.style.shadowBlur > 0 ||
                    preset.style.shadowOffsetX !== 0 ||
                    preset.style.shadowOffsetY !== 0)
                    ? `${preset.style.shadowOffsetX * 0.5}px ${preset.style.shadowOffsetY * 0.5}px ${preset.style.shadowBlur * 0.5}px ${preset.style.shadowColor}`
                    : undefined,
                textTransform:
                  preset.style.textTransform === "none"
                    ? undefined
                    : preset.style.textTransform,
              }}
            >
              Hello
            </div>
            <div className="text-[10px] text-[var(--muted-foreground)] mt-1.5 truncate">
              {preset.name}
            </div>
          </button>
        );
      })}
    </div>
  );
}
