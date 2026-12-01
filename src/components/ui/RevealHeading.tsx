"use client";

import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";
import { cn } from "@/lib/utils";

type Props = {
  children: React.ReactNode;
  as?: "h2" | "h3";
  eyebrow?: string;
  index?: string;
  className?: string;
  id?: string;
  /** Let the live-build agents type this heading in (see src/effects/liveBuild). */
  agent?: boolean;
};

/** Section heading revealed with a clip-path mask wipe + rise as it enters the viewport. */
export function RevealHeading({ children, as: Tag = "h2", eyebrow, index, className, id, agent = false }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: root.current, start: "top 85%", once: true },
        });
        tl.fromTo(
          "[data-wipe]",
          { clipPath: "inset(0% 100% 0% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "expo.inOut" },
        )
          .fromTo(
            "[data-reveal-inner]",
            { yPercent: 105, clipPath: "inset(0% 0% 100% 0%)" },
            { yPercent: 0, clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "expo.out" },
            0.15,
          );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className={cn("relative", className)}>
      {(eyebrow || index) && (
        <div className="mb-6 flex items-center gap-3 text-muted">
          {index && <span className="label-mono text-accent-text">{index}</span>}
          <span data-wipe className="block h-px w-12 bg-current" aria-hidden="true" />
          {eyebrow && <span className="label-mono">{eyebrow}</span>}
        </div>
      )}
      <Tag
        id={id}
        className="text-display-lg font-semibold text-balance"
        {...(agent ? { "data-agent": "type", "data-agent-label": Tag.toUpperCase() } : {})}
      >
        <span className="block overflow-hidden pb-[0.08em]">
          <span data-reveal-inner className="block">
            {children}
          </span>
        </span>
      </Tag>
    </div>
  );
}
