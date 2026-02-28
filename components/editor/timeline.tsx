"use client";

import { useMemo, useCallback, useRef } from "react";
import { useStore } from "@/lib/store";
import { generateSegments } from "@/lib/caption-engine";

export function Timeline() {
  const words = useStore((s) => s.words);
  const wordsPerGroup = useStore((s) => s.settings.wordsPerGroup);
  const currentTime = useStore((s) => s.currentTime);
  const playbackRate = useStore((s) => s.playbackRate);
  const videoDuration = useStore((s) => s.videoDuration);
  const setCurrentTime = useStore((s) => s.setCurrentTime);
  const setPlaybackRate = useStore((s) => s.setPlaybackRate);
  const containerRef = useRef<HTMLDivElement>(null);

  const segments = useMemo(
    () => generateSegments(words, wordsPerGroup),
    [words, wordsPerGroup]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!containerRef.current || videoDuration <= 0) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      const time = pct * videoDuration;

      // Also seek the video element
      const video = document.querySelector("video");
      if (video) {
        video.currentTime = time;
      }
      setCurrentTime(time);
    },
    [videoDuration, setCurrentTime]
  );

  if (words.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-[var(--muted-foreground)]">
        No captions to display
      </div>
    );
  }

  const playheadPct = videoDuration > 0 ? (currentTime / videoDuration) * 100 : 0;
  const speedOptions = [0.5, 0.75, 1, 1.25, 1.5, 2];

  return (
    <div className="h-full flex flex-col gap-2 py-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs text-[var(--muted-foreground)]">
          Timeline
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">
            Speed
          </span>
          <div className="flex items-center gap-1 rounded-md bg-[var(--muted)] p-0.5">
            {speedOptions.map((rate) => {
              const isActive = Math.abs(playbackRate - rate) < 0.001;
              return (
                <button
                  key={rate}
                  onClick={() => setPlaybackRate(rate)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                    isActive
                      ? "bg-white text-black"
                      : "text-[var(--muted-foreground)] hover:text-white"
                  }`}
                  title={`Set playback speed to ${rate}x`}
                >
                  {rate}x
                </button>
              );
            })}
          </div>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">
            {segments.length} segments
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative flex-1 bg-[var(--muted)] rounded-lg cursor-pointer overflow-hidden min-h-[40px]"
        onClick={handleClick}
      >
        {/* Segments */}
        {segments.map((seg, i) => {
          const left = (seg.start / videoDuration) * 100;
          const width = ((seg.end - seg.start) / videoDuration) * 100;
          const isActive = currentTime >= seg.start && currentTime <= seg.end;

          return (
            <div
              key={seg.id}
              className={`absolute top-1 bottom-1 rounded transition-colors ${
                isActive
                  ? "bg-white/30"
                  : i % 2 === 0
                    ? "bg-white/8"
                    : "bg-white/12"
              }`}
              style={{
                left: `${left}%`,
                width: `${Math.max(width, 0.3)}%`,
              }}
              title={seg.text}
            >
              <span className="absolute inset-0 flex items-center px-1 text-[9px] text-white/60 truncate overflow-hidden">
                {seg.text}
              </span>
            </div>
          );
        })}

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
          style={{ left: `${playheadPct}%` }}
        >
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-red-500" />
        </div>
      </div>
    </div>
  );
}
