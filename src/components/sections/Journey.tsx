"use client";

import { useRef } from "react";
import { journey } from "@/data/content";
import { gsap, useGSAP, MOTION_OK, ScrollTrigger } from "@/lib/gsap";
import { RevealHeading } from "@/components/ui/RevealHeading";

export function Journey() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        // The line draws itself with scroll…
        gsap.fromTo(
          "[data-line]",
          { scaleY: 0 },
          { scaleY: 1, ease: "none", scrollTrigger: { trigger: "[data-timeline]", start: "top 65%", end: "bottom 65%", scrub: 0.5 } },
        );
        // …and each year node pops in as the line reaches it.
        gsap.utils.toArray<HTMLElement>("[data-node]").forEach((item) => {
          const dot = item.querySelector("[data-dot]");
          const body = item.querySelectorAll("[data-node-body]");
          gsap.set(dot, { scale: 0 });
          gsap.set(body, { opacity: 0, y: 30 });
          ScrollTrigger.create({
            trigger: item,
            start: "top 65%",
            onEnter: () => {
              gsap.to(dot, { scale: 1, duration: 0.8, ease: "back.out(3)" });
              gsap.to(body, { opacity: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.08 });
            },
            onLeaveBack: () => {
              gsap.to(dot, { scale: 0, duration: 0.3 });
              gsap.to(body, { opacity: 0, y: 30, duration: 0.4 });
            },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="journey" aria-labelledby="journey-title" data-agent-section className="relative py-[clamp(6rem,14vw,12rem)]">
      <div className="container-x">
        <RevealHeading id="journey-title" index="04" eyebrow="Journey" agent>
          My journey so far
        </RevealHeading>

        <ol data-timeline className="relative mt-16 md:mt-24">
          {/* Track + self-drawing line */}
          <span aria-hidden="true" className="absolute bottom-0 left-[11px] top-0 w-px bg-line md:left-1/2" />
          <span aria-hidden="true" data-line className="absolute bottom-0 left-[11px] top-0 w-px origin-top bg-accent md:left-1/2" />

          {journey.map((step, i) => {
            const right = i % 2 === 1;
            return (
              <li key={`${step.year}-${i}`} data-node className="relative grid pb-14 pl-12 last:pb-0 md:grid-cols-2 md:gap-16 md:pl-0 md:pb-24">
                <span
                  data-dot
                  aria-hidden="true"
                  className="absolute left-0 top-2 grid size-[23px] place-items-center rounded-full border border-accent bg-bg md:left-1/2 md:-translate-x-1/2"
                >
                  <span className="size-2 rounded-full bg-spark" />
                </span>
                <div className={right ? "md:col-start-2" : "md:pr-8 md:text-right"}>
                  <p data-node-body data-agent="type" className="font-display text-[clamp(2.5rem,6vw,5rem)] font-bold leading-none tracking-[-0.05em] text-accent-text">
                    {step.year}
                  </p>
                  <h3 data-node-body data-agent="type" data-agent-label={step.year} className="mt-3 font-display text-xl font-semibold md:text-2xl">
                    {step.title}
                  </h3>
                  <p data-node-body data-agent="type" className={`mt-3 max-w-md text-muted ${right ? "" : "md:ml-auto"}`}>
                    {step.body}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
