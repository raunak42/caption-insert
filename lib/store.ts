"use client";

import { create } from "zustand";
import type {
  Word,
  CaptionStyle,
  HighlightStyle,
  CaptionPosition,
  CaptionSettings,
  VideoSource,
  ExportPhase,
} from "./types";
import { DEFAULT_SETTINGS, STYLE_PRESETS } from "./constants";

function normalizeStyle(style: CaptionStyle): CaptionStyle {
  return {
    ...style,
    shadowEnabled: style.shadowEnabled ?? true,
    wordSpacing: style.wordSpacing ?? 0,
  };
}

function normalizeHighlight(highlight: HighlightStyle): HighlightStyle {
  return {
    ...highlight,
    shadowEnabled: highlight.shadowEnabled ?? true,
  };
}

interface AppState {
  // Video
  videoSource: VideoSource;
  videoFile: File | null;
  videoUrl: string;
  videoDuration: number;
  videoWidth: number;
  videoHeight: number;

  // Transcription
  words: Word[];
  isTranscribing: boolean;
  transcriptionProgress: number;
  transcriptionError: string | null;

  // Editor
  settings: CaptionSettings;
  currentTime: number;
  playbackRate: number;
  isPlaying: boolean;
  isDraggingCaption: boolean;

  // Export
  isExporting: boolean;
  exportPhase: ExportPhase;
  exportProgress: number;
  exportedUrl: string | null;

  // Video actions
  setVideoFile: (file: File) => void;
  clearVideo: () => void;
  setVideoDuration: (d: number) => void;
  setVideoDimensions: (w: number, h: number) => void;

  // Transcription actions
  setWords: (words: Word[]) => void;
  setIsTranscribing: (v: boolean) => void;
  setTranscriptionProgress: (p: number) => void;
  setTranscriptionError: (e: string | null) => void;
  updateWord: (id: string, text: string) => void;

  // Settings actions
  updateStyle: (updates: Partial<CaptionStyle>) => void;
  updateHighlight: (updates: Partial<HighlightStyle>) => void;
  updatePosition: (pos: Partial<CaptionPosition>) => void;
  setWordsPerGroup: (n: number) => void;
  applyPreset: (presetId: string) => void;

  // Editor actions
  setCurrentTime: (t: number) => void;
  setPlaybackRate: (rate: number) => void;
  setIsPlaying: (p: boolean) => void;
  setIsDraggingCaption: (d: boolean) => void;

  // Export actions
  setIsExporting: (v: boolean) => void;
  setExportPhase: (phase: ExportPhase) => void;
  setExportProgress: (p: number) => void;
  setExportedUrl: (url: string | null) => void;
  resetExport: () => void;
}

export const useStore = create<AppState>((set) => ({
  // Video
  videoSource: null,
  videoFile: null,
  videoUrl: "",
  videoDuration: 0,
  videoWidth: 1080,
  videoHeight: 1920,

  // Transcription
  words: [],
  isTranscribing: false,
  transcriptionProgress: 0,
  transcriptionError: null,

  // Editor
  settings: {
    ...DEFAULT_SETTINGS,
    style: normalizeStyle(DEFAULT_SETTINGS.style),
    highlight: normalizeHighlight(DEFAULT_SETTINGS.highlight),
  },
  currentTime: 0,
  playbackRate: 1,
  isPlaying: false,
  isDraggingCaption: false,

  // Export
  isExporting: false,
  exportPhase: "idle",
  exportProgress: 0,
  exportedUrl: null,

  // Video actions
  setVideoFile: (file) => {
    const url = URL.createObjectURL(file);
    set({
      videoSource: "file",
      videoFile: file,
      videoUrl: url,
      words: [],
      transcriptionError: null,
      exportedUrl: null,
      exportPhase: "idle",
    });
  },
  clearVideo: () =>
    set((state) => {
      if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
      if (state.exportedUrl) URL.revokeObjectURL(state.exportedUrl);
      return {
        videoSource: null,
        videoFile: null,
        videoUrl: "",
        videoDuration: 0,
        videoWidth: 1080,
        videoHeight: 1920,
        words: [],
        isTranscribing: false,
        transcriptionProgress: 0,
        transcriptionError: null,
        currentTime: 0,
        playbackRate: 1,
        isPlaying: false,
        isExporting: false,
        exportPhase: "idle",
        exportProgress: 0,
        exportedUrl: null,
      };
    }),
  setVideoDuration: (d) => set({ videoDuration: d }),
  setVideoDimensions: (w, h) => set({ videoWidth: w, videoHeight: h }),

  // Transcription actions
  setWords: (words) => set({ words, isTranscribing: false, transcriptionError: null }),
  setIsTranscribing: (v) => set({ isTranscribing: v }),
  setTranscriptionProgress: (p) => set({ transcriptionProgress: p }),
  setTranscriptionError: (e) => set({ transcriptionError: e, isTranscribing: false }),
  updateWord: (id, text) =>
    set((state) => ({
      words: state.words.map((w) => (w.id === id ? { ...w, text } : w)),
    })),

  // Settings actions
  updateStyle: (updates) =>
    set((state) => ({
      settings: {
        ...state.settings,
        style: normalizeStyle({ ...state.settings.style, ...updates }),
      },
    })),
  updateHighlight: (updates) =>
    set((state) => ({
      settings: {
        ...state.settings,
        highlight: normalizeHighlight({ ...state.settings.highlight, ...updates }),
      },
    })),
  updatePosition: (pos) =>
    set((state) => ({
      settings: {
        ...state.settings,
        position: { ...state.settings.position, ...pos },
      },
    })),
  setWordsPerGroup: (n) =>
    set((state) => ({
      settings: { ...state.settings, wordsPerGroup: n },
    })),
  applyPreset: (presetId) => {
    const preset = STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    set((state) => ({
      settings: {
        ...state.settings,
        style: normalizeStyle({ ...preset.style }),
        highlight: normalizeHighlight({ ...preset.highlight }),
      },
    }));
  },

  // Editor actions
  setCurrentTime: (t) => set({ currentTime: t }),
  setPlaybackRate: (rate) =>
    set({
      playbackRate: Math.min(2, Math.max(0.25, rate)),
    }),
  setIsPlaying: (p) => set({ isPlaying: p }),
  setIsDraggingCaption: (d) => set({ isDraggingCaption: d }),

  // Export actions
  setIsExporting: (v) => set({ isExporting: v }),
  setExportPhase: (phase) => set({ exportPhase: phase }),
  setExportProgress: (p) => set({ exportProgress: p }),
  setExportedUrl: (url) =>
    set({
      exportedUrl: url,
      isExporting: false,
      exportPhase: url ? "done" : "idle",
    }),
  resetExport: () =>
    set((state) => {
      if (state.exportedUrl) URL.revokeObjectURL(state.exportedUrl);
      return {
        isExporting: false,
        exportPhase: "idle",
        exportProgress: 0,
        exportedUrl: null,
      };
    }),
}));
