"use client";

import { useStore } from "@/lib/store";
import { WORDS_PER_GROUP_OPTIONS } from "@/lib/constants";

export function WordGroupingControl() {
  const wordsPerGroup = useStore((s) => s.settings.wordsPerGroup);
  const setWordsPerGroup = useStore((s) => s.setWordsPerGroup);

  return (
    <div className="flex flex-wrap gap-1">
      {WORDS_PER_GROUP_OPTIONS.map((opt) => {
        const isSelected = wordsPerGroup === opt.value;
        const isIntelligentFit = opt.value === 0;

        const intelligentBorderStyle = isIntelligentFit
          ? {
              border: "1.5px solid transparent",
              backgroundImage:
                "linear-gradient(rgb(20 20 20), rgb(20 20 20)), conic-gradient(from 180deg, #ff5b5b, #ffd45b, #66ffb6, #66a3ff, #c26bff, #ff5b5b)",
              backgroundOrigin: "border-box",
              backgroundClip: "padding-box, border-box",
              boxShadow: isSelected
                ? "0 0 0 1px rgba(255,212,91,0.45), 0 0 14px rgba(194,107,255,0.35)"
                : "0 0 0 1px rgba(255,212,91,0.25), 0 0 10px rgba(102,163,255,0.2)",
            }
          : undefined;

        return (
          <button
            key={opt.value}
            onClick={() => setWordsPerGroup(opt.value)}
            style={intelligentBorderStyle}
            className={`
              py-1.5 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer
              ${isIntelligentFit
                ? `text-white ${isSelected ? "animate-pulse" : ""}`
                : isSelected
                  ? "bg-white text-black"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-white"
              }
            `}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
