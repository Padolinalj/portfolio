"use client";

import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Project } from "@/data/content";
import { useLenis } from "@/components/providers/SmoothScroll";
import { EASE } from "@/lib/gsap";
import { CaseStudyBody, ProjectCover } from "./CaseStudy";

/** Full case study in a modal. The cover morphs from the card via a shared `layoutId`. */
export function ProjectModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const lenis = useLenis();
  const closeBtn = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const inertTargets = ["main", "site-footer", "site-header"].map((id) => document.getElementById(id));
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    inertTargets.forEach((t) => t?.setAttribute("inert", ""));
    closeBtn.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      // Keep Tab focus inside the dialog.
      if (e.key === "Tab" && dialog.current) {
        const focusables = dialog.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lenis?.start();
      document.documentElement.style.overflow = "";
      inertTargets.forEach((t) => t?.removeAttribute("inert"));
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [lenis, onClose]);

  return createPortal(
    <div ref={dialog} className="fixed inset-0 z-[130]" role="dialog" aria-modal="true" aria-labelledby={`modal-${project.slug}`}>
      <motion.div
        className="absolute inset-0 bg-ink/60 backdrop-blur-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div data-lenis-prevent className="absolute inset-0 overflow-y-auto overscroll-contain" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="mx-auto my-3 w-[calc(100%-1.5rem)] max-w-6xl overflow-hidden rounded-[1.75rem] bg-bg shadow-2xl md:my-8 md:w-[calc(100%-4rem)]">
          <ProjectCover project={project} priority className="aspect-[16/10] w-full md:aspect-[21/9]" sizes="(min-width: 1200px) 72rem, 100vw" />
          <motion.div
            className="p-6 md:p-12"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20, transition: { duration: 0.25 } }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.25 }}
          >
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <p className="label-mono text-muted">
                  {project.number} · {project.label} · {project.year}
                </p>
                <h2 id={`modal-${project.slug}`} className="text-display-md mt-3 font-semibold">
                  {project.title}
                </h2>
                <p className="mt-4 max-w-2xl text-lg text-muted">{project.summary}</p>
              </div>
              <Link
                href={`/projects/${project.slug}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-medium transition-colors hover:border-accent hover:text-accent-text"
              >
                Full page <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <div className="mt-12">
              <CaseStudyBody project={project} />
            </div>
          </motion.div>
        </div>
      </div>
      <button
        ref={closeBtn}
        type="button"
        onClick={onClose}
        aria-label="Close case study"
        className="fixed right-5 top-5 z-10 grid size-12 place-items-center rounded-full bg-fg text-bg shadow-lg transition-transform duration-500 ease-premium hover:rotate-90 md:right-10 md:top-10"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>,
    document.body,
  );
}
