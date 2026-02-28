"use client";

import { useState, useCallback } from "react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  computeCaptionFrame,
  computeVideoRect,
  drawCaptionFrame,
} from "@/lib/caption-renderer";
import type { CaptionSettings, Word } from "@/lib/types";

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    const candidate = (err as { message?: unknown }).message;
    if (typeof candidate === "string" && candidate.length > 0) return candidate;
  }
  return "Unknown error";
}

function getFfmpegLogDetails(logs: string[]): string {
  const interesting = logs.filter((line) =>
    /(error|failed|invalid|cannot|no such|unknown|abort|conversion)/i.test(line)
  );
  const selected = (interesting.length > 0 ? interesting : logs).slice(-8);
  return selected.join(" | ");
}

type FfmpegProgressEvent = { progress: number };
type FfmpegLogEvent = { type: string; message: string };

interface FfmpegLike {
  on(event: "progress", cb: (payload: FfmpegProgressEvent) => void): void;
  on(event: "log", cb: (payload: FfmpegLogEvent) => void): void;
  load(config: { coreURL: string; wasmURL: string }): Promise<unknown>;
  writeFile(path: string, data: Uint8Array): Promise<unknown>;
  exec(args: string[]): Promise<number>;
  readFile(path: string, encoding?: "binary" | "utf8"): Promise<Uint8Array | string>;
}

type FfmpegCtor = new () => FfmpegLike;

declare global {
  interface Window {
    FFmpegWASM?: { FFmpeg?: FfmpegCtor };
  }
}

async function loadFfmpegRuntime(): Promise<FfmpegCtor> {
  const existing = window.FFmpegWASM?.FFmpeg;
  if (existing) return existing;

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/ffmpeg/ffmpeg.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load /ffmpeg/ffmpeg.js"));
    document.head.appendChild(script);
  });

  const loaded = window.FFmpegWASM?.FFmpeg;
  if (!loaded) throw new Error("FFmpeg runtime is unavailable after script load");
  return loaded;
}

function chooseRecorderMimeType(): string {
  const candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];

  for (const candidate of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return "video/webm";
}

function toUint8Array(buffer: ArrayBuffer): Uint8Array {
  const arr = new Uint8Array(buffer.byteLength);
  arr.set(new Uint8Array(buffer));
  return arr;
}

async function waitForVideoMetadata(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= 1) return;
  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Failed to load video metadata"));
    };
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };

    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
  });
}

interface RecordCaptionedVideoParams {
  videoFile: File;
  words: Word[];
  settings: CaptionSettings;
  videoWidth: number;
  videoHeight: number;
  fps: number;
  onProgress?: (fraction: number) => void;
}

async function recordCaptionedVideo({
  videoFile,
  words,
  settings,
  videoWidth,
  videoHeight,
  fps,
  onProgress,
}: RecordCaptionedVideoParams): Promise<{ blob: Blob; mimeType: string }> {
  const video = document.createElement("video");
  const canvas = document.createElement("canvas");
  const sourceUrl = URL.createObjectURL(videoFile);

  video.src = sourceUrl;
  video.preload = "auto";
  video.playsInline = true;
  video.muted = true;
  video.volume = 0;

  canvas.width = videoWidth;
  canvas.height = videoHeight;

  video.style.position = "fixed";
  video.style.left = "-99999px";
  video.style.width = "1px";
  video.style.height = "1px";
  canvas.style.position = "fixed";
  canvas.style.left = "-99999px";
  canvas.style.width = "1px";
  canvas.style.height = "1px";

  document.body.appendChild(video);
  document.body.appendChild(canvas);

  try {
    await waitForVideoMetadata(video);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not get canvas 2D context for export");
    }

    const duration = Math.max(video.duration || 0, 0.001);
    const renderRect = computeVideoRect(videoWidth, videoHeight, videoWidth, videoHeight);

    const drawCurrentFrame = () => {
      ctx.clearRect(0, 0, videoWidth, videoHeight);
      ctx.drawImage(video, 0, 0, videoWidth, videoHeight);

      const frame = computeCaptionFrame({
        words,
        currentTime: video.currentTime,
        settings,
        videoRect: renderRect,
        videoSize: { width: videoWidth, height: videoHeight },
        ctx,
      });

      if (frame) {
        drawCaptionFrame(ctx, frame);
      }

      if (onProgress) {
        onProgress(Math.min(1, video.currentTime / duration));
      }
    };

    const canvasStream = canvas.captureStream(fps);
    const captureVideo = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const sourceCapture =
      typeof captureVideo.captureStream === "function"
        ? captureVideo.captureStream()
        : typeof captureVideo.mozCaptureStream === "function"
          ? captureVideo.mozCaptureStream()
          : null;

    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (sourceCapture) {
      tracks.push(...sourceCapture.getAudioTracks());
    }

    const outputStream = new MediaStream(tracks);
    const mimeType = chooseRecorderMimeType();
    const recorder = new MediaRecorder(outputStream, { mimeType });

    const chunks: BlobPart[] = [];
    let recorderError: string | null = null;

    const recorderDone = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          chunks.push(evt.data);
        }
      };
      recorder.onerror = () => {
        recorderError = "MediaRecorder failed while exporting";
      };
      recorder.onstop = () => {
        if (recorderError) {
          reject(new Error(recorderError));
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
        resolve(blob);
      };
    });

    let rafId = 0;
    const renderLoop = () => {
      drawCurrentFrame();
      if (!video.paused && !video.ended) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    recorder.start(200);
    drawCurrentFrame();

    await video.play();
    rafId = requestAnimationFrame(renderLoop);

    await new Promise<void>((resolve, reject) => {
      const onEnded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Video playback failed during export"));
      };
      const cleanup = () => {
        video.removeEventListener("ended", onEnded);
        video.removeEventListener("error", onError);
      };

      video.addEventListener("ended", onEnded);
      video.addEventListener("error", onError);
    });

    cancelAnimationFrame(rafId);
    drawCurrentFrame();

    if (recorder.state !== "inactive") {
      recorder.stop();
    }

    const recordedBlob = await recorderDone;

    tracks.forEach((track) => track.stop());

    if (recordedBlob.size === 0) {
      throw new Error("Recorded output is empty");
    }

    return {
      blob: recordedBlob,
      mimeType: recorder.mimeType || mimeType,
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
    video.pause();
    video.src = "";
    if (video.parentNode) video.parentNode.removeChild(video);
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }
}

async function transcodeToMp4(
  inputBlob: Blob,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const FFmpegCtor = await loadFfmpegRuntime();
  const ffmpeg = new FFmpegCtor();
  const ffmpegLogs: string[] = [];

  ffmpeg.on("progress", ({ progress }) => {
    if (onProgress) onProgress(progress);
  });
  ffmpeg.on("log", ({ type, message }) => {
    if (type === "stderr" && message.trim()) {
      ffmpegLogs.push(message.trim());
      if (ffmpegLogs.length > 40) ffmpegLogs.shift();
    }
  });

  const origin = window.location.origin;
  await ffmpeg.load({
    coreURL: `${origin}/ffmpeg/ffmpeg-core.js`,
    wasmURL: `${origin}/ffmpeg/ffmpeg-core.wasm`,
  });

  const inputBuffer = await inputBlob.arrayBuffer();
  await ffmpeg.writeFile("input.webm", toUint8Array(inputBuffer));

  const attempts: string[][] = [
    [
      "-i",
      "input.webm",
      "-c:v",
      "mpeg4",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-movflags",
      "+faststart",
      "output.mp4",
    ],
    ["-i", "input.webm", "-movflags", "+faststart", "output.mp4"],
  ];

  let lastError = "";

  for (const args of attempts) {
    const exitCode = await ffmpeg.exec(args);
    if (exitCode === 0) {
      const outputData = await ffmpeg.readFile("output.mp4", "binary");
      if (outputData instanceof Uint8Array && outputData.byteLength > 0) {
        const bytes = new Uint8Array(outputData.byteLength);
        bytes.set(outputData);
        return new Blob([bytes], { type: "video/mp4" });
      }
      lastError = "FFmpeg produced empty MP4 output";
      continue;
    }

    const details = getFfmpegLogDetails(ffmpegLogs);
    lastError = details || `FFmpeg exited with code ${exitCode}`;
  }

  throw new Error(lastError || "Failed to transcode export to MP4");
}

function getPhaseLabel(phase: string): string {
  if (phase === "preparing") return "Preparing export...";
  if (phase === "rendering") return "Rendering captions...";
  if (phase === "transcoding") return "Transcoding to MP4...";
  if (phase === "done") return "Done";
  if (phase === "error") return "Export failed";
  return "Exporting video...";
}

export function ExportPanel() {
  const [showModal, setShowModal] = useState(false);

  const videoFile = useStore((s) => s.videoFile);
  const words = useStore((s) => s.words);
  const settings = useStore((s) => s.settings);
  const videoWidth = useStore((s) => s.videoWidth);
  const videoHeight = useStore((s) => s.videoHeight);
  const isExporting = useStore((s) => s.isExporting);
  const exportPhase = useStore((s) => s.exportPhase);
  const exportProgress = useStore((s) => s.exportProgress);
  const exportedUrl = useStore((s) => s.exportedUrl);
  const setIsExporting = useStore((s) => s.setIsExporting);
  const setExportPhase = useStore((s) => s.setExportPhase);
  const setExportProgress = useStore((s) => s.setExportProgress);
  const setExportedUrl = useStore((s) => s.setExportedUrl);
  const resetExport = useStore((s) => s.resetExport);

  const handleExport = useCallback(async () => {
    if (!videoFile || words.length === 0) return;

    resetExport();
    setIsExporting(true);
    setExportPhase("preparing");
    setExportProgress(2);

    try {
      const recordFps = 30;
      const recorded = await recordCaptionedVideo({
        videoFile,
        words,
        settings,
        videoWidth,
        videoHeight,
        fps: recordFps,
        onProgress: (fraction) => {
          setExportPhase("rendering");
          setExportProgress(5 + Math.round(fraction * 55));
        },
      });

      let finalBlob = recorded.blob;
      if (!/video\/mp4/i.test(recorded.mimeType)) {
        setExportPhase("transcoding");
        finalBlob = await transcodeToMp4(recorded.blob, (progress) => {
          setExportProgress(65 + Math.round(progress * 30));
        });
      }

      if (finalBlob.size === 0) {
        throw new Error("Export produced an empty file");
      }

      const url = URL.createObjectURL(finalBlob);
      setExportedUrl(url);
      setExportPhase("done");
      setExportProgress(100);
      setIsExporting(false);
    } catch (err) {
      console.error("Export failed:", err);
      setIsExporting(false);
      setExportPhase("error");
      setExportProgress(0);
      const message = getErrorMessage(err);
      const detail =
        message !== "Unknown error"
          ? message
          : "Export pipeline failed. Check browser console for details.";
      alert(`Export failed: ${detail}. Try a smaller video or different browser.`);
    }
  }, [
    videoFile,
    words,
    settings,
    videoWidth,
    videoHeight,
    setIsExporting,
    setExportPhase,
    setExportProgress,
    setExportedUrl,
    resetExport,
  ]);

  const handleDownload = useCallback(() => {
    if (!exportedUrl) return;
    const a = document.createElement("a");
    a.href = exportedUrl;
    a.download = "captioned-video.mp4";
    a.click();
  }, [exportedUrl]);

  return (
    <>
      <Button
        onClick={() => setShowModal(true)}
        disabled={words.length === 0}
        size="sm"
      >
        {isExporting ? "Exporting..." : exportedUrl ? "Download" : "Export Video"}
      </Button>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Export Video"
      >
        {exportedUrl ? (
          <div className="space-y-4">
            <div className="rounded-lg overflow-hidden bg-black">
              <video
                src={exportedUrl}
                controls
                className="w-full max-h-[300px] object-contain"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleDownload} className="flex-1">
                Download Video
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  resetExport();
                  setShowModal(false);
                }}
              >
                Close
              </Button>
            </div>
          </div>
        ) : isExporting ? (
          <div className="space-y-4">
            <ProgressBar progress={exportProgress} label={getPhaseLabel(exportPhase)} />
            <p className="text-xs text-[var(--muted-foreground)]">
              This may take a while for longer videos. Please keep this tab open.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-[var(--muted-foreground)]">
              Export uses the same caption renderer as preview for visual parity.
              The render runs locally in your browser and outputs MP4.
            </p>
            <div className="flex gap-2">
              <Button onClick={handleExport} className="flex-1">
                Start Export
              </Button>
              <Button variant="secondary" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
