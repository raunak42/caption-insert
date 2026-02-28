// === Core Transcription Types ===

export interface Word {
  id: string;
  text: string;
  start: number; // seconds
  end: number; // seconds
  confidence: number; // 0-1
}

export interface CaptionSegment {
  id: string;
  words: Word[];
  text: string; // computed: words joined by spaces
  start: number; // first word's start
  end: number; // last word's end
}

// === Style Types ===

export type TextTransform = "uppercase" | "lowercase" | "none";
export type AnimationType = "none" | "pop" | "fade" | "slide-up" | "bounce";
export type HighlightType =
  | "background"
  | "color"
  | "scale"
  | "glow"
  | "outline";

export interface CaptionStyle {
  id: string;
  name: string;
  fontFamily: string;
  fontVariableClass: string;
  fontSize: number; // 24-120px
  color: string; // hex
  strokeColor: string; // hex
  strokeWidth: number; // 0-8px
  shadowEnabled: boolean;
  shadowColor: string; // hex or rgba
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowBlur: number;
  textTransform: TextTransform;
  letterSpacing: number;
  wordSpacing: number; // additional spacing between words (auto-min still applied)
  animation: AnimationType;
}

export interface HighlightStyle {
  enabled: boolean;
  type: HighlightType;
  color: string; // active word text color
  backgroundColor: string; // active word bg color (for 'background' type)
  scale: number; // scale factor for 'scale' type
  shadowEnabled: boolean;
}

export interface CaptionPosition {
  x: number; // 0-100% from left
  y: number; // 0-100% from top
}

export interface CaptionSettings {
  style: CaptionStyle;
  highlight: HighlightStyle;
  position: CaptionPosition;
  wordsPerGroup: number; // 0=intelligent fit, 1-5 fixed, 999=sentence
}

// === Project State ===

export type VideoSource = "file" | null;
export type ExportPhase =
  | "idle"
  | "preparing"
  | "rendering"
  | "transcoding"
  | "done"
  | "error";

export interface ProjectState {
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

  // Editor state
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
}

// === API Types ===

export interface TranscribeResponse {
  words: Word[];
  duration: number;
}

export interface DeepgramWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
  punctuated_word: string;
}

export interface DeepgramResponse {
  results: {
    channels: Array<{
      alternatives: Array<{
        words: DeepgramWord[];
        transcript: string;
      }>;
    }>;
  };
  metadata: {
    duration: number;
  };
}

// === Font Metadata ===

export interface FontOption {
  id: string;
  name: string;
  family: string;
  variableClass: string;
}

// === Style Preset ===

export interface StylePreset {
  id: string;
  name: string;
  style: CaptionStyle;
  highlight: HighlightStyle;
}
