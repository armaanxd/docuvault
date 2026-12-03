"use client";

import { motion } from "motion/react";
import { useMotionPreset } from "./motion";

export function CitationChip({ label, onClick }: { label: string; onClick: (event: React.MouseEvent<HTMLButtonElement>) => void }) {
  const variants = useMotionPreset("pulse");

  return (
    <motion.button
      type="button"
      variants={variants}
      initial="hidden"
      animate="show"
      onClick={onClick}
      aria-label={`Show source: ${label}`}
      className="mx-0.5 inline-block rounded-full bg-accent-soft px-2.5 align-baseline text-xs font-bold leading-5 text-ink shadow-chip"
    >
      {label}
    </motion.button>
  );
}
