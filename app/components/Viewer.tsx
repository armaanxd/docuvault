"use client";

import { useEffect, useEffectEvent, useId, useRef, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { ExternalLink, X } from "lucide-react";
import type { DocKind } from "@/lib/extract";
import { useMotionPreset } from "./motion";
import { KIND_TAG } from "./types";

const PHONE = "(max-width: 767px)";

export function useIsPhone() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(PHONE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

type ViewerProps = {
  open: boolean;
  title: string;
  kind: DocKind;
  text: string;
  highlight: { start: number; end: number } | null;
  originalUrl?: string;
  onClose: () => void;
  // Where focus goes on close; defaults to whatever was focused when the viewer opened.
  returnFocusTo?: HTMLElement | null;
};

export function Viewer(props: ViewerProps) {
  const isPhone = useIsPhone();

  return (
    <AnimatePresence custom={isPhone}>
      {props.open ? <Panel key="viewer" {...props} isPhone={isPhone} /> : null}
    </AnimatePresence>
  );
}

function Panel({ title, kind, text, highlight, originalUrl, onClose, returnFocusTo, isPhone }: ViewerProps & { isPhone: boolean }) {
  const variants = useMotionPreset("slide");
  const reduced = useReducedMotion();
  const drag = useDragControls();
  const panel = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLElement>(null);
  const titleId = useId();
  const close = useEffectEvent(onClose);
  const getTrigger = useEffectEvent(() => returnFocusTo ?? (document.activeElement as HTMLElement | null));

  // Focus moves in on open and back to the trigger (e.g. the citation chip) on close.
  useEffect(() => {
    const trigger = getTrigger();
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, []);

  useEffect(() => {
    mark.current?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  }, [highlight?.start, highlight?.end, text, reduced]);

  const start = highlight ? Math.max(0, Math.min(highlight.start, text.length)) : 0;
  const end = highlight ? Math.max(start, Math.min(highlight.end, text.length)) : 0;
  const tag = KIND_TAG[kind];

  return (
    <>
      {isPhone ? (
        <motion.div
          aria-hidden
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 bg-ink/20"
        />
      ) : null}
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal={isPhone}
        aria-labelledby={titleId}
        tabIndex={-1}
        variants={variants}
        custom={isPhone}
        initial="hidden"
        animate="show"
        exit="hidden"
        drag={isPhone ? "y" : false}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 120 || info.velocity.y > 500) onClose();
        }}
        className={`fixed z-50 flex flex-col bg-white/95 shadow-sheet backdrop-blur focus-visible:outline-none ${
          isPhone ? "inset-x-0 bottom-0 h-[72dvh] rounded-t-3xl" : "inset-y-3 right-3 w-[420px] rounded-3xl"
        }`}
      >
        <div
          onPointerDown={(event) => isPhone && drag.start(event)}
          className={`px-5 pt-3 pb-3 ${isPhone ? "cursor-grab touch-none" : "pt-5"}`}
        >
          {isPhone ? <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/30" /> : null}
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-extrabold tracking-wide">
              <span aria-hidden className={`size-2 rounded-full ${tag.dot}`} />
              {tag.label}
            </span>
            <h2 id={titleId} className="min-w-0 flex-1 font-bold leading-snug">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="-mt-1 rounded-full p-1.5 hover:bg-cream"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          {originalUrl ? (
            <a
              href={originalUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-2"
            >
              Open original <ExternalLink size={14} aria-hidden />
            </a>
          ) : null}
        </div>
        <div tabIndex={0} role="region" aria-label="Document text" className="flex-1 overflow-y-auto px-5 pb-6">
          <p className="whitespace-pre-wrap text-sm leading-7">
            {highlight ? (
              <>
                {text.slice(0, start)}
                <mark ref={mark} className="rounded bg-highlight px-0.5 text-ink">
                  {text.slice(start, end)}
                </mark>
                {text.slice(end)}
              </>
            ) : (
              text
            )}
          </p>
        </div>
      </motion.div>
    </>
  );
}
