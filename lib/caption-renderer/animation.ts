import type { AnimationType } from "@/lib/types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export interface SegmentAnimationState {
  opacity: number;
  scale: number;
  translateY: number;
}

export function getSegmentAnimationState(
  animation: AnimationType,
  elapsed: number,
  renderScale: number
): SegmentAnimationState {
  const t = Math.max(0, elapsed);

  if (animation === "none") {
    return { opacity: 1, scale: 1, translateY: 0 };
  }

  if (animation === "pop") {
    const p = clamp(t / 0.2, 0, 1);
    const eased = easeOutCubic(p);
    let scale = 1;
    if (p < 0.5) {
      const p2 = p / 0.5;
      scale = 0.8 + (1.05 - 0.8) * easeOutCubic(p2);
    } else {
      const p2 = (p - 0.5) / 0.5;
      scale = 1.05 + (1 - 1.05) * easeOutCubic(p2);
    }
    return { opacity: eased, scale, translateY: 0 };
  }

  if (animation === "fade") {
    const p = clamp(t / 0.3, 0, 1);
    return { opacity: easeOutCubic(p), scale: 1, translateY: 0 };
  }

  if (animation === "slide-up") {
    const p = clamp(t / 0.25, 0, 1);
    const eased = easeOutCubic(p);
    const startDy = 20 * renderScale;
    return {
      opacity: eased,
      scale: 1,
      translateY: startDy * (1 - eased),
    };
  }

  // bounce
  const p = clamp(t / 0.3, 0, 1);
  let translateY = 0;
  if (p < 0.5) {
    const p2 = p / 0.5;
    translateY = -8 * renderScale * easeInOutSine(p2);
  } else {
    const p2 = (p - 0.5) / 0.5;
    translateY = -8 * renderScale * (1 - easeInOutSine(p2));
  }

  return { opacity: 1, scale: 1, translateY };
}

export function getWordPopScale(elapsed: number): number {
  const p = clamp(elapsed / 0.15, 0, 1);
  if (p < 0.5) {
    const p2 = p / 0.5;
    return 1 + 0.15 * easeOutCubic(p2);
  }
  const p2 = (p - 0.5) / 0.5;
  return 1 + 0.15 * (1 - easeOutCubic(p2));
}
