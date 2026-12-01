"use client";

import { gsap, useGSAP, MOTION_OK, ScrollTrigger } from "@/lib/gsap";

/**
 * Fades + lifts every `[data-reveal]` element inside `scope` as it scrolls into view.
 * Elements stay fully visible for reduced motion (nothing is hidden outside matchMedia).
 */
export function useReveal(scope: React.RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const items = gsap.utils.toArray<HTMLElement>("[data-reveal]");
        gsap.set(items, { y: 48, opacity: 0 });
        ScrollTrigger.batch(items, {
          start: "top 88%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, { y: 0, opacity: 1, duration: 1.2, ease: "expo.out", stagger: 0.08, overwrite: true }),
        });
      });
      return () => mm.revert();
    },
    { scope },
  );
}
