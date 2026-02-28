"use client";

import { useState, useRef, useCallback, DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";

const MAX_VIDEO_UPLOAD_BYTES = 500 * 1024 * 1024;
const MAX_TRANSCRIBE_FILE_BYTES = 25 * 1024 * 1024;
const DEFAULT_AUDIO_BITRATE = 64_000;
const MIN_AUDIO_BITRATE = 16_000;
const MAX_AUDIO_BITRATE = 96_000;
const DIRECT_TRANSCRIBE_MIME_TYPES = new Set(["video/mp4", "video/webm", "video/mpeg"]);
const DIRECT_TRANSCRIBE_EXTENSIONS = new Set(["mp4", "webm", "mpeg", "mpg"]);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx === -1 ? "" : name.slice(idx + 1).toLowerCase();
}

function canSendFileDirectlyForTranscription(file: File): boolean {
  if (file.size > MAX_TRANSCRIBE_FILE_BYTES) return false;
  if (DIRECT_TRANSCRIBE_MIME_TYPES.has(file.type)) return true;
  return DIRECT_TRANSCRIBE_EXTENSIONS.has(getExtension(file.name));
}

function chooseAudioRecorderMimeType(): string | undefined {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
  ];

  for (const candidate of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

function waitForVideoMetadata(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= 1) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Could not read video metadata"));
    };
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };

    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
  });
}

function targetAudioBitrate(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return DEFAULT_AUDIO_BITRATE;
  }
  const headroomBytes = Math.floor(MAX_TRANSCRIBE_FILE_BYTES * 0.9);
  const bitsPerSecond = Math.floor((headroomBytes * 8) / durationSeconds);
  return clamp(bitsPerSecond, MIN_AUDIO_BITRATE, MAX_AUDIO_BITRATE);
}

function extractAudioFromVideo(
  videoFile: File,
  onProgress?: (fraction: number) => void
): Promise<File> {
  return new Promise<File>(async (resolve, reject) => {
    const sourceUrl = URL.createObjectURL(videoFile);
    const video = document.createElement("video");
    video.preload = "auto";
    video.playsInline = true;
    video.muted = true;
    video.volume = 0;
    video.src = sourceUrl;

    const cleanup = () => {
      video.pause();
      video.src = "";
      URL.revokeObjectURL(sourceUrl);
    };

    try {
      await waitForVideoMetadata(video);

      const captureVideo = video as HTMLVideoElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      const sourceStream =
        typeof captureVideo.captureStream === "function"
          ? captureVideo.captureStream()
          : typeof captureVideo.mozCaptureStream === "function"
            ? captureVideo.mozCaptureStream()
            : null;

      if (!sourceStream) {
        throw new Error("Audio extraction is not supported in this browser");
      }

      const audioTracks = sourceStream.getAudioTracks();
      if (audioTracks.length === 0) {
        throw new Error("No audio track found in the selected video");
      }

      const mimeType = chooseAudioRecorderMimeType();
      const recorderStream = new MediaStream(audioTracks);
      const recorder = new MediaRecorder(recorderStream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: targetAudioBitrate(video.duration),
      });
      const chunks: BlobPart[] = [];

      const done = new Promise<Blob>((resolveBlob, rejectBlob) => {
        recorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) chunks.push(evt.data);
        };
        recorder.onerror = () => {
          rejectBlob(new Error("Failed while encoding audio for transcription"));
        };
        recorder.onstop = () => {
          resolveBlob(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
        };
      });

      const onTimeUpdate = () => {
        if (!onProgress || !video.duration) return;
        onProgress(Math.min(1, video.currentTime / video.duration));
      };
      video.addEventListener("timeupdate", onTimeUpdate);

      recorder.start(1_000);
      await video.play();
      await new Promise<void>((resolveEnded, rejectEnded) => {
        const onEnded = () => {
          detach();
          resolveEnded();
        };
        const onError = () => {
          detach();
          rejectEnded(new Error("Video playback failed during audio extraction"));
        };
        const detach = () => {
          video.removeEventListener("ended", onEnded);
          video.removeEventListener("error", onError);
        };

        video.addEventListener("ended", onEnded);
        video.addEventListener("error", onError);
      });

      if (recorder.state !== "inactive") {
        recorder.stop();
      }

      video.removeEventListener("timeupdate", onTimeUpdate);
      audioTracks.forEach((track) => track.stop());
      sourceStream.getTracks().forEach((track) => track.stop());

      const audioBlob = await done;
      if (audioBlob.size === 0) {
        throw new Error("Audio extraction produced an empty file");
      }
      if (audioBlob.size > MAX_TRANSCRIBE_FILE_BYTES) {
        const sizeMb = (audioBlob.size / (1024 * 1024)).toFixed(1);
        throw new Error(
          `Extracted audio is ${sizeMb}MB, above the 25MB transcription limit. Trim the video and try again.`
        );
      }

      const type = audioBlob.type || "audio/webm";
      const ext = type.includes("mp4") ? "m4a" : "webm";
      const fileName = videoFile.name.replace(/\.[^.]+$/, "");
      resolve(new File([audioBlob], `${fileName}-audio.${ext}`, { type }));
    } catch (err) {
      reject(err);
    } finally {
      cleanup();
    }
  });
}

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
      if (!file.type.startsWith("video/")) {
        setError("Please upload a valid video file");
        return;
      }
      if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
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

      // Extract compressed audio so larger videos can still be transcribed.
      setTranscriptionProgress(25);
      const audioForTranscription =
        canSendFileDirectlyForTranscription(videoFile)
          ? videoFile
          : await extractAudioFromVideo(videoFile, (fraction) => {
            const progress = 25 + Math.round(fraction * 30);
            setTranscriptionProgress(progress);
          });

      setTranscriptionProgress(60);

      // Send audio to transcription API
      const formData = new FormData();
      formData.append("audio", audioForTranscription);

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      setTranscriptionProgress(90);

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
                or click to browse — any video up to 500MB (audio is compressed automatically)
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
