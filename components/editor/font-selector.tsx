"use client";

import { useStore } from "@/lib/store";
import { FONT_OPTIONS } from "@/lib/fonts";

export function FontSelector() {
  const currentFontFamily = useStore((s) => s.settings.style.fontFamily);
  const updateStyle = useStore((s) => s.updateStyle);

  return (
    <div className="grid grid-cols-2 gap-1.5">
      {FONT_OPTIONS.map((font) => {
        const isActive = currentFontFamily === font.family;

        return (
          <button
            key={font.id}
            onClick={() =>
              updateStyle({
                fontFamily: font.family,
                fontVariableClass: font.variableClass,
              })
            }
            className={`
              py-2 px-3 rounded-lg text-left transition-colors cursor-pointer
              border
              ${isActive
                ? "border-white bg-white/10"
                : "border-[var(--border)] bg-[var(--muted)] hover:border-[var(--border-hover)]"
              }
            `}
          >
            <span
              className="text-base block truncate"
              style={{ fontFamily: font.family }}
            >
              {font.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
