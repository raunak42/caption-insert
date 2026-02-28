"use client";

import { useRef, useEffect, useCallback, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { CaptionOverlay } from "./caption-overlay";
import { formatTime } from "@/lib/utils";
import { computeVideoRect } from "@/lib/caption-renderer";

export function VideoPreview() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const videoUrl = useStore((s) => s.videoUrl);
  const isPlaying = useStore((s) => s.isPlaying);
  const currentTime = useStore((s) => s.currentTime);
  const videoDuration = useStore((s) => s.videoDuration);
  const playbackRate = useStore((s) => s.playbackRate);
  const setCurrentTime = useStore((s) => s.setCurrentTime);
  const setIsPlaying = useStore((s) => s.setIsPlaying);
  const setVideoDuration = useStore((s) => s.setVideoDuration);
  const setVideoDimensions = useStore((s) => s.setVideoDimensions);
  const videoWidth = useStore((s) => s.videoWidth);
  const videoHeight = useStore((s) => s.videoHeight);

  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const videoRect = useMemo(
    () =>
      computeVideoRect(
        containerSize.width,
        containerSize.height,
        videoWidth,
        videoHeight
      ),
    [containerSize.width, containerSize.height, videoWidth, videoHeight]
  );

  // Measure container
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // RAF loop for smooth time sync
  useEffect(() => {
    if (!isPlaying) {
      cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = () => {
      if (videoRef.current) {
        setCurrentTime(videoRef.current.currentTime);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, setCurrentTime]);

  // Sync video element with store state for seeking
  const handleSeek = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!videoRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      const time = pct * videoDuration;
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    },
    [videoDuration, setCurrentTime]
  );

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play();
    } else {
      video.pause();
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate]);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setVideoDuration(video.duration);
    setVideoDimensions(video.videoWidth, video.videoHeight);
  }, [setVideoDuration, setVideoDimensions]);

  return (
    <div className="flex flex-col h-full">
      {/* Video container with overlay */}
      <div
        ref={containerRef}
        className="group relative flex-1 bg-black rounded-lg overflow-hidden cursor-pointer"
        onClick={togglePlayPause}
      >
        <video
          ref={videoRef}
          src={videoUrl}
          className="w-full h-full object-contain"
          onLoadedMetadata={handleLoadedMetadata}
          onLoadedData={() => {
            if (videoRef.current) {
              videoRef.current.playbackRate = playbackRate;
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          playsInline
        />

        <CaptionOverlay
          containerWidth={containerSize.width}
          containerHeight={containerSize.height}
          videoRect={videoRect}
        />

        {/* Play/pause icon overlay */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {!isPlaying ? (
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="white"
              style={{
                filter:
                  "drop-shadow(0 0 1px rgba(0,0,0,1)) drop-shadow(0 2px 0 rgba(0,0,0,1)) drop-shadow(2px 0 0 rgba(0,0,0,1)) drop-shadow(-2px 0 0 rgba(0,0,0,1))",
              }}
            >
              <polygon points="5,3 19,12 5,21" />
            </svg>
          ) : (
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="white"
              className="opacity-0 group-hover:opacity-100 transition-opacity duration-150"
              style={{
                filter:
                  "drop-shadow(0 0 1px rgba(0,0,0,1)) drop-shadow(0 2px 0 rgba(0,0,0,1)) drop-shadow(2px 0 0 rgba(0,0,0,1)) drop-shadow(-2px 0 0 rgba(0,0,0,1))",
              }}
            >
              <rect x="6" y="4" width="4.5" height="16" rx="0.5" />
              <rect x="13.5" y="4" width="4.5" height="16" rx="0.5" />
            </svg>
          )}
        </div>
      </div>

      {/* Playback scrubber */}
      <div className="mt-2">
        <div
          className="relative h-6 cursor-pointer group flex items-center"
          onClick={handleSeek}
        >
          <div className="w-full h-1 rounded-full bg-[var(--border)] group-hover:h-1.5 transition-all">
            <div
              className="h-full rounded-full bg-white"
              style={{
                width: `${videoDuration > 0 ? (currentTime / videoDuration) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)] font-mono mt-0.5">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(videoDuration)}</span>
        </div>
      </div>
    </div>
  );
}
