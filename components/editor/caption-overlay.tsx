"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import { useStore } from "@/lib/store";
import {
  computeCaptionFrame,
  clampCaptionPosition,
  drawCaptionFrame,
  type CaptionRenderFrame,
  type RenderRect,
} from "@/lib/caption-renderer";

interface CaptionOverlayProps {
  containerWidth: number;
  containerHeight: number;
  videoRect: RenderRect;
}

interface DragState {
  startClientX: number;
  startClientY: number;
  startPosX: number;
  startPosY: number;
  frameWidth: number;
  frameHeight: number;
}

export function CaptionOverlay({
  containerWidth,
  containerHeight,
  videoRect,
}: CaptionOverlayProps) {
  const words = useStore((s) => s.words);
  const settings = useStore((s) => s.settings);
  const currentTime = useStore((s) => s.currentTime);
  const videoWidth = useStore((s) => s.videoWidth);
  const videoHeight = useStore((s) => s.videoHeight);
  const isDraggingCaption = useStore((s) => s.isDraggingCaption);
  const updatePosition = useStore((s) => s.updatePosition);
  const setIsDraggingCaption = useStore((s) => s.setIsDraggingCaption);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<CaptionRenderFrame | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const [frameForHandle, setFrameForHandle] = useState<CaptionRenderFrame | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || containerWidth <= 0 || containerHeight <= 0) {
      frameRef.current = null;
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      frameRef.current = null;
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(containerWidth * dpr);
    canvas.height = Math.round(containerHeight * dpr);
    canvas.style.width = `${containerWidth}px`;
    canvas.style.height = `${containerHeight}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, containerWidth, containerHeight);

    const frame = computeCaptionFrame({
      words,
      currentTime,
      settings,
      videoRect,
      videoSize: {
        width: videoWidth,
        height: videoHeight,
      },
      ctx,
    });

    frameRef.current = frame;
    setFrameForHandle(frame);

    if (frame) {
      drawCaptionFrame(ctx, frame);
    }
  }, [
    containerWidth,
    containerHeight,
    words,
    currentTime,
    settings,
    videoRect,
    videoWidth,
    videoHeight,
  ]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const frame = frameRef.current;
      if (!frame) return;

      e.preventDefault();
      e.stopPropagation();

      dragStateRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPosX: settings.position.x,
        startPosY: settings.position.y,
        frameWidth: frame.bounds.width,
        frameHeight: frame.bounds.height,
      };

      setIsDraggingCaption(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [settings.position.x, settings.position.y, setIsDraggingCaption]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const dragState = dragStateRef.current;
      if (!dragState || videoRect.width <= 0 || videoRect.height <= 0 || videoWidth <= 0) return;

      const dx = e.clientX - dragState.startClientX;
      const dy = e.clientY - dragState.startClientY;

      const desiredPosition = {
        x: dragState.startPosX + (dx / videoRect.width) * 100,
        y: dragState.startPosY + (dy / videoRect.height) * 100,
      };

      const renderScale = videoRect.width / videoWidth;
      const clamped = clampCaptionPosition(
        desiredPosition,
        { width: dragState.frameWidth, height: dragState.frameHeight },
        videoRect,
        renderScale
      );

      updatePosition(clamped);
    },
    [updatePosition, videoRect, videoWidth]
  );

  const handlePointerUp = useCallback(() => {
    dragStateRef.current = null;
    setIsDraggingCaption(false);
  }, [setIsDraggingCaption]);

  const handleStyle = frameForHandle
    ? {
        left: `${Math.max(0, frameForHandle.bounds.x - 6)}px`,
        top: `${Math.max(0, frameForHandle.bounds.y - 6)}px`,
        width: `${frameForHandle.bounds.width + 12}px`,
        height: `${frameForHandle.bounds.height + 12}px`,
      }
    : undefined;

  return (
    <div className="absolute inset-0 pointer-events-none">
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {frameForHandle && handleStyle ? (
        <div
          className={`
            absolute pointer-events-auto cursor-grab active:cursor-grabbing
            rounded-md border-2 border-dashed transition-all
            ${isDraggingCaption
              ? "border-white bg-white/12 shadow-[0_0_24px_rgba(255,255,255,0.45)]"
              : "border-white/85 bg-white/[0.08] shadow-[0_0_14px_rgba(255,255,255,0.28)] hover:border-white hover:bg-white/[0.12]"
            }
          `}
          style={handleStyle}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div className="pointer-events-none absolute -top-7 left-0 rounded border border-white/30 bg-black/75 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
            Drag to reposition
          </div>
        </div>
      ) : null}
    </div>
  );
}
