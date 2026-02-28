import { nanoid } from "nanoid";
import type { Word, CaptionSegment } from "./types";

/**
 * Groups words into caption segments based on wordsPerGroup.
 * wordsPerGroup=0 means intelligent-fit mode (fallback here uses 1-word segments).
 * wordsPerGroup=999 means sentence mode (split on punctuation).
 */
export function generateSegments(
  words: Word[],
  wordsPerGroup: number
): CaptionSegment[] {
  if (words.length === 0) return [];

  if (wordsPerGroup <= 0) {
    return words.map((word) => createSegment([word]));
  }

  if (wordsPerGroup >= 999) {
    return generateSentenceSegments(words);
  }

  const segments: CaptionSegment[] = [];
  for (let i = 0; i < words.length; i += wordsPerGroup) {
    const group = words.slice(i, i + wordsPerGroup);
    segments.push(createSegment(group));
  }
  return segments;
}

function generateSentenceSegments(words: Word[]): CaptionSegment[] {
  const segments: CaptionSegment[] = [];
  let current: Word[] = [];

  for (const word of words) {
    current.push(word);
    // Split on sentence-ending punctuation
    if (/[.!?]$/.test(word.text)) {
      segments.push(createSegment(current));
      current = [];
    }
  }

  // Remaining words
  if (current.length > 0) {
    segments.push(createSegment(current));
  }

  return segments;
}

function createSegment(words: Word[]): CaptionSegment {
  return {
    id: nanoid(),
    words,
    text: words.map((w) => w.text).join(" "),
    start: words[0].start,
    end: words[words.length - 1].end,
  };
}

/**
 * Find the active segment for a given time.
 * Returns null if no segment is active at that time.
 */
export function getActiveSegment(
  segments: CaptionSegment[],
  time: number
): CaptionSegment | null {
  // Binary search for efficiency with many segments
  let low = 0;
  let high = segments.length - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const seg = segments[mid];

    if (time < seg.start) {
      high = mid - 1;
    } else if (time > seg.end) {
      low = mid + 1;
    } else {
      return seg;
    }
  }

  return null;
}

/**
 * Find the index of the currently active word within a segment.
 * Returns the index of the word being spoken at the given time.
 */
export function getActiveWordIndex(
  segment: CaptionSegment,
  time: number
): number {
  for (let i = segment.words.length - 1; i >= 0; i--) {
    if (time >= segment.words[i].start) return i;
  }
  return 0;
}

/**
 * Find the index of the active word from the raw word array.
 * Returns -1 when there is no active word.
 */
export function getActiveWordIndexFromWords(
  words: Word[],
  time: number
): number {
  if (words.length === 0) return -1;
  if (time < words[0].start) return -1;

  for (let i = words.length - 1; i >= 0; i--) {
    if (time >= words[i].start) return i;
  }
  return -1;
}
