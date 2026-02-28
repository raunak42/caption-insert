"use client";

import { useCallback, useRef } from "react";
import { useStore } from "@/lib/store";

export function CaptionTextEditor() {
  const words = useStore((s) => s.words);
  const currentTime = useStore((s) => s.currentTime);
  const setCurrentTime = useStore((s) => s.setCurrentTime);
  const updateWord = useStore((s) => s.updateWord);
  const editingRef = useRef<string | null>(null);

  const handleWordClick = useCallback(
    (wordStart: number) => {
      const video = document.querySelector("video");
      if (video) {
        video.currentTime = wordStart;
      }
      setCurrentTime(wordStart);
    },
    [setCurrentTime]
  );

  const handleBlur = useCallback(
    (wordId: string, e: React.FocusEvent<HTMLSpanElement>) => {
      editingRef.current = null;
      const newText = e.currentTarget.textContent?.trim();
      if (newText && newText.length > 0) {
        updateWord(wordId, newText);
      }
    },
    [updateWord]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLSpanElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.currentTarget.blur();
      }
    },
    []
  );

  if (words.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-[var(--muted-foreground)]">
        Transcript will appear here after transcription
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-1 mb-2">
        <span className="text-xs text-[var(--muted-foreground)]">
          Transcript
        </span>
        <span className="text-xs text-[var(--muted-foreground)]">
          Click word to seek — double-click to edit
        </span>
      </div>

      <div className="flex-1 overflow-y-auto rounded-lg bg-[var(--muted)] p-3 leading-relaxed">
        {words.map((word) => {
          const isActive =
            currentTime >= word.start && currentTime <= word.end;

          return (
            <span
              key={word.id}
              onClick={() => handleWordClick(word.start)}
              onDoubleClick={() => {
                editingRef.current = word.id;
              }}
              onBlur={(e) => handleBlur(word.id, e)}
              onKeyDown={handleKeyDown}
              contentEditable
              suppressContentEditableWarning
              className={`
                inline cursor-pointer px-0.5 rounded text-sm transition-colors
                hover:bg-white/10
                focus:outline-none focus:bg-white/20 focus:ring-1 focus:ring-white/30
                ${isActive ? "bg-white/15 text-white" : "text-[var(--foreground)]"}
              `}
            >
              {word.text}{" "}
            </span>
          );
        })}
      </div>
    </div>
  );
}
