"use client";

import { VideoPreview } from "./video-preview";
import { Timeline } from "./timeline";
import { StylePanel } from "./style-panel";
import { CaptionTextEditor } from "./caption-text-editor";
import { ExportPanel } from "./export-panel";

export function EditorLayout() {
  return (
    <div className="h-screen flex flex-col bg-[var(--background)]">
      {/* Header */}
      <header className="h-14 border-b border-[var(--border)] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-3">
          <a href="/" className="text-sm font-bold tracking-tight hover:opacity-80 transition-opacity">
            Caption Studio
          </a>
        </div>
        <ExportPanel />
      </header>

      {/* Main content */}
      <div className="flex-1 flex min-h-0">
        {/* Left: video + timeline + transcript */}
        <div className="flex-1 flex flex-col min-w-0 p-4 gap-3">
          {/* Video preview */}
          <div className="flex-1 min-h-0">
            <VideoPreview />
          </div>

          {/* Timeline */}
          <div className="h-[72px] shrink-0">
            <Timeline />
          </div>

          {/* Transcript editor */}
          <div className="h-[140px] shrink-0 overflow-hidden">
            <CaptionTextEditor />
          </div>
        </div>

        {/* Right: style panel */}
        <div className="w-[340px] shrink-0 border-l border-[var(--border)] overflow-y-auto">
          <StylePanel />
        </div>
      </div>
    </div>
  );
}
