"use client";

import { useSyncExternalStore } from "react";
import type { Variants } from "motion/react";

// Short, bouncy springs. Use with initial="hidden" animate="show" exit="hidden"; `custom` is the stagger index (or isPhone for slide).
const spring = { type: "spring", stiffness: 520, damping: 26 } as const;

export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: (i: number = 0) => ({ opacity: 1, scale: 1, transition: { ...spring, delay: i * 0.07 } }),
};

export const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 360, damping: 28 } },
};

export const slide: Variants = {
  hidden: (isPhone: boolean) => (isPhone ? { y: "100%" } : { x: "100%" }),
  show: { x: 0, y: 0, transition: { type: "spring", stiffness: 380, damping: 36 } },
};

// One pulse on mount, never repeats.
export const pulse: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: [0.6, 1.18, 1], transition: { duration: 0.5, ease: "easeOut" } },
};

// Also snaps transforms to rest: the server renders the spring presets' hidden state before the client knows the preference.
const instant = { duration: 0 };
const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, scale: 1, x: 0, y: 0, transition: { duration: 0.2, scale: instant, x: instant, y: instant } },
};

const presets = { pop, rise, slide, pulse };

const REDUCE = "(prefers-reduced-motion: reduce)";

// Like motion's useReducedMotion, but false during hydration so the first client render matches the server HTML.
function useReducedMotionSafe() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

export function useMotionPreset(name: keyof typeof presets): Variants {
  return useReducedMotionSafe() ? fade : presets[name];
}
