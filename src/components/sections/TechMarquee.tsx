"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { marquee } from "@/data/content";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";

function Row({ items, agent = false }: { items: string[]; agent?: boolean }) {
  return (
    <>
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className="flex shrink-0 items-center gap-[clamp(1.5rem,4vw,3.5rem)] pr-[clamp(1.5rem,4vw,3.5rem)]">
          <span className="whitespace-nowrap" {...(agent ? { "data-agent": "logo", "data-agent-label": item } : {})}>
            {item}
          </span>
          <svg viewBox="0 0 20 20" className="size-[0.45em] shrink-0 text-spark" aria-hidden="true">
            <path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" fill="currentColor" />
          </svg>
        </span>
      ))}
    </>
  );
}

/**
 * Infinite tech-stack marquee. Always drifts. With full motion, scroll velocity speeds it
 * up and scrolling up reverses it; with reduced motion it keeps a slow, steady drift.
 * A pause button stops it (WCAG 2.2.2) and it idles while off-screen.
 */
export function TechMarquee() {
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useGSAP(
    () => {
      const tracks = gsap.utils.toArray<HTMLElement>("[data-track]");
      const fullMotion = window.matchMedia(MOTION_OK);
      const state = { dir: 1, boost: 0, x: [0, 0] };
      let lastY = window.scrollY;
      let lastT = performance.now();
      let visible = true;

      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
      });
      if (root.current) io.observe(root.current);

      const tick = () => {
        const now = performance.now();
        const dt = Math.min((now - lastT) / 1000, 0.05);
        lastT = now;
        const y = window.scrollY;
        const v = (y - lastY) / Math.max(dt, 0.001); // px / s
        lastY = y;
        if (pausedRef.current || !visible) return;

        let speed = 28; // gentle drift for reduced motion
        if (fullMotion.matches) {
          if (Math.abs(v) > 20) state.dir = v > 0 ? 1 : -1;
          state.boost += (Math.min(Math.abs(v) / 300, 10) - state.boost) * 0.1;
          speed = (40 + state.boost * 60) * state.dir;
        }

        tracks.forEach((track, i) => {
          const half = track.scrollWidth / 2;
          if (!half) return;
          const sign = i % 2 === 0 ? -1 : 1;
          state.x[i] = gsap.utils.wrap(-half, 0, state.x[i] + sign * speed * dt);
          gsap.set(track, { x: state.x[i] });
        });
      };
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        io.disconnect();
      };
    },
    { scope: root },
  );

  return (
    <section aria-label="Tech stack" data-agent-section className="relative overflow-hidden border-y border-line py-[clamp(1.5rem,4vw,3rem)]">
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? "Play tech stack animation" : "Pause tech stack animation"}
        className="absolute bottom-1 right-[clamp(0.25rem,2vw,1.5rem)] z-10 grid size-11 place-items-center rounded-full text-muted transition-colors hover:text-fg"
      >
        {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
      </button>
      <h2 className="sr-only">Technologies I work with</h2>
      <ul className="sr-only">
        {marquee.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <div ref={root} aria-hidden="true" className="grid gap-[clamp(0.5rem,1.5vw,1rem)] font-display font-semibold tracking-tight">
        <div className="flex overflow-hidden">
          <div data-track className="marquee-track flex text-[clamp(2.25rem,7vw,6.5rem)] leading-none">
            <Row items={marquee} agent />
            <Row items={marquee} agent />
          </div>
        </div>
        <div className="flex overflow-hidden">
          <div
            data-track
            className="marquee-track flex text-[clamp(2.25rem,7vw,6.5rem)] leading-none text-transparent"
            style={{ WebkitTextStroke: "1px var(--fg)" }}
          >
            <Row items={[...marquee].reverse()} />
            <Row items={[...marquee].reverse()} />
          </div>
        </div>
      </div>
    </section>
  );
}
