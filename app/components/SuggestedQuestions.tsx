"use client";

import { motion } from "motion/react";
import { useMotionPreset } from "./motion";

export function SuggestedQuestions({
  questions,
  onPick,
}: {
  questions: { id: string; question: string }[];
  onPick: (id: string) => void;
}) {
  const variants = useMotionPreset("pop");
  if (questions.length === 0) return null;

  return (
    <section aria-labelledby="suggested-heading">
      <h2 id="suggested-heading" className="mb-2 text-sm font-semibold text-ink-soft">
        Try asking
      </h2>
      <ul className="flex flex-wrap gap-2">
        {questions.map((q, i) => (
          <motion.li key={q.id} variants={variants} custom={i} initial="hidden" animate="show">
            <button
              type="button"
              onClick={() => onPick(q.id)}
              className="rounded-full bg-white px-4 py-2 text-left text-sm font-medium shadow-chip transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              {q.question}
            </button>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
