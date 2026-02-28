"use client";

import { useState, useRef, useCallback, DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";

const ACCEPTED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-msvideo",
  "video/x-matroska",
];

export function VideoUpload() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    videoFile,
    videoUrl,
    isTranscribing,
    transcriptionProgress,
    transcriptionError,
    setVideoFile,
    setIsTranscribing,
    setTranscriptionProgress,
    setTranscriptionError,
    setWords,
    setVideoDuration,
    setVideoDimensions,
  } = useStore();

  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      if (!ACCEPTED_VIDEO_TYPES.includes(file.type)) {
        setError("Please upload a valid video file (MP4, WebM, MOV, AVI, MKV)");
        return;
      }
      if (file.size > 500 * 1024 * 1024) {
        setError("File is too large. Please use a video under 500MB.");
        return;
      }
      setVideoFile(file);
    },
    [setVideoFile]
  );

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleTranscribe = useCallback(async () => {
    if (!videoFile) {
      setError("Please upload a video");
      return;
    }

    setError(null);
    setIsTranscribing(true);
    setTranscriptionProgress(10);

    try {
      // Get video metadata
      const videoEl = document.createElement("video");
      videoEl.preload = "metadata";
      videoEl.src = videoUrl;
      await new Promise<void>((resolve) => {
        videoEl.onloadedmetadata = () => {
          setVideoDuration(videoEl.duration);
          setVideoDimensions(videoEl.videoWidth, videoEl.videoHeight);
          resolve();
        };
      });

      setTranscriptionProgress(20);

      // Send video directly to transcription API
      const formData = new FormData();
      formData.append("audio", videoFile);

      setTranscriptionProgress(40);

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      setTranscriptionProgress(80);

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Transcription failed");
      }

      const data = await response.json();
      setWords(data.words);
      setTranscriptionProgress(100);

      // Navigate to editor
      router.push("/editor");
    } catch (err) {
      setTranscriptionError(
        err instanceof Error ? err.message : "Transcription failed"
      );
    }
  }, [
    videoFile,
    videoUrl,
    router,
    setIsTranscribing,
    setTranscriptionProgress,
    setTranscriptionError,
    setWords,
    setVideoDuration,
    setVideoDimensions,
  ]);

  return (
    <div className="w-full max-w-xl mx-auto space-y-6">
      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => fileInputRef.current?.click()}
        className={`
          relative border-2 border-dashed rounded-xl p-12
          flex flex-col items-center justify-center gap-4
          cursor-pointer transition-colors duration-200
          ${isDragOver
            ? "border-white bg-white/5"
            : videoFile
              ? "border-[var(--border-hover)] bg-[var(--muted)]"
              : "border-[var(--border)] hover:border-[var(--border-hover)] hover:bg-[var(--muted)]"
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
          className="hidden"
        />

        {videoFile ? (
          <>
            <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="text-center w-full max-w-full min-w-0">
              <p
                className="text-sm font-medium break-all whitespace-normal w-full max-w-full"
                title={videoFile.name}
              >
                {videoFile.name}
              </p>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
              </p>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              Click to change file
            </p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium">Drop your video here</p>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                or click to browse — MP4, WebM, MOV (max 500MB)
              </p>
            </div>
          </>
        )}
      </div>

      {/* Transcription progress */}
      {isTranscribing && (
        <ProgressBar
          progress={transcriptionProgress}
          label="Transcribing audio..."
        />
      )}

      {/* Error display */}
      {(error || transcriptionError) && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error || transcriptionError}
        </div>
      )}

      {/* Start button */}
      <Button
        onClick={handleTranscribe}
        disabled={!videoFile || isTranscribing}
        size="lg"
        className="w-full"
      >
        {isTranscribing ? "Transcribing..." : "Generate Captions"}
      </Button>
    </div>
  );
}
