"use client";

import { ArrowDownRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import { about, hero, person } from "@/data/content";
import { Magnetic } from "@/components/ui/MagneticButton";
import { scrollToHash, useLenis } from "@/components/providers/SmoothScroll";
import { cn } from "@/lib/utils";
import { LIVEBUILD_REPLAY, LIVEBUILD_SELECT, type LiveBuildSelectDetail } from "@/effects/liveBuild/events";
import { createHeroIntro } from "@/effects/liveBuild/heroIntro";
import "@/effects/liveBuild/liveBuild.css";

type CSSVars = React.CSSProperties & Record<`--${string}`, string | number>;

/** Desktop + mouse + motion allowed: parallax, spotlight and live cells only run here. */
const DESKTOP_MOTION = "(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/** Grid cell size from the --grid-cell token (48px desktop / 32px mobile). */
const cellSize = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--grid-cell")) || 48;
/** Grid origin = the container's left edge (mirrors --gx in globals.css). */
const gridX = () => Math.max(0, (window.innerWidth - 1920) / 2) + Math.min(64, Math.max(16, window.innerWidth * 0.04));

/** Parallax depth in px at the edge of the screen (word least, decorations most). Active after the intro. */
const DEPTH = { word: 4, photo: 8, deco: 14 };

/** Original 4-point sparkle. */
function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 0C12.9 6.6 17.4 11.1 24 12 17.4 12.9 12.9 17.4 12 24 11.1 17.4 6.6 12.9 0 12 6.6 11.1 11.1 6.6 12 0Z" fill="currentColor" />
    </svg>
  );
}


function Stats({ className }: { className?: string }) {
  return (
    <ul className={cn("flex gap-8", className)} aria-label="At a glance">
      {hero.stats.map((s) => (
        <li key={s.label} data-build="stat" className="border-l-2 border-accent pl-3">
          <span data-stat-value className="block font-display text-3xl font-bold leading-none tracking-tight">
            {s.value}
          </span>
          <span className="label-mono mt-1.5 block text-muted">{s.label}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * First view: a layered "editorial poster".
 *   0 background · 1 design-canvas grid · 2 accent glow · 3 giant word · 4 cut-out photo
 *   text column (the real <h1>) · 5 stats, sparkles, cursors, vertical label
 * Final layout is plain HTML/CSS. The entrance is owned by ONE master timeline:
 * src/effects/liveBuild/heroIntro.ts (elements are tagged with data-build="…").
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const lenis = useLenis();

  // The photo is the largest thing in the first view: fetch it first.
  preload(hero.photo.webp, { as: "image", type: "image/webp", fetchPriority: "high" });

  // The intro: one master timeline owns every hero entrance (see heroIntro.ts). Replay via the HUD or footer.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const intro = createHeroIntro(el);
    const onReplay = () => intro.replay();
    window.addEventListener(LIVEBUILD_REPLAY, onReplay);
    return () => {
      window.removeEventListener(LIVEBUILD_REPLAY, onReplay);
      intro.destroy();
    };
  }, []);

  const spotRef = useRef<HTMLDivElement>(null);
  const spotInnerRef = useRef<HTMLDivElement>(null);
  const cellsRef = useRef<HTMLDivElement>(null);
  const marksRef = useRef<HTMLDivElement>(null);

  /*
   * Desktop + mouse only (never with reduced motion), paused off-screen or in a hidden tab:
   *  · parallax of the layers (--mx/--my) and the grid spotlight share ONE rAF loop
   *  · "live" cells softly fill every 1.5–3s (max 3, away from the name and the face)
   */
  useEffect(() => {
    const el = root.current;
    const spot = spotRef.current;
    const inner = spotInnerRef.current;
    const cells = cellsRef.current;
    if (!el || !spot || !inner || !cells) return;
    if (!window.matchMedia(DESKTOP_MOTION).matches) return;

    let visible = true;
    let raf = 0;
    let cellTimer = 0;
    const par = { tx: 0, ty: 0, x: 0, y: 0 };
    const sp = { tx: 0, ty: 0, x: 0, y: 0, on: false };
    const half = (parseFloat(getComputedStyle(el).getPropertyValue("--spot-size")) || 300) / 2;
    const running = () => visible && !document.hidden;

    const tick = () => {
      raf = 0;
      par.x += (par.tx - par.x) * 0.08;
      par.y += (par.ty - par.y) * 0.08;
      sp.x += (sp.tx - sp.x) * 0.14; // the spotlight lags gently behind the cursor
      sp.y += (sp.ty - sp.y) * 0.14;
      el.style.setProperty("--mx", par.x.toFixed(3));
      el.style.setProperty("--my", par.y.toFixed(3));
      spot.style.transform = `translate3d(${(sp.x - half).toFixed(1)}px, ${(sp.y - half).toFixed(1)}px, 0)`;
      inner.style.transform = `translate3d(${(half - sp.x).toFixed(1)}px, ${(half - sp.y).toFixed(1)}px, 0)`;
      const moving = Math.abs(par.tx - par.x) + Math.abs(par.ty - par.y) > 0.001 || Math.abs(sp.tx - sp.x) + Math.abs(sp.ty - sp.y) > 0.3;
      if (moving && running()) raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf && running()) raf = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !running()) return;
      par.tx = (e.clientX / window.innerWidth) * 2 - 1;
      par.ty = (e.clientY / window.innerHeight) * 2 - 1;
      const r = el.getBoundingClientRect();
      sp.tx = e.clientX - r.left;
      sp.ty = e.clientY - r.top;
      if (!sp.on) {
        sp.on = true;
        sp.x = sp.tx;
        sp.y = sp.ty;
        spot.classList.add("is-on");
      }
      kick();
    };
    const onLeave = () => {
      sp.on = false;
      spot.classList.remove("is-on");
    };

    // ── live cells ──
    const live = new Map<string, HTMLElement>();
    const spawnOne = () => {
      const s = el.getBoundingClientRect();
      const c = cellSize(el);
      const gx = gridX();
      const rel = (r: DOMRect | undefined, f = { l: 0, t: 0, r: 1, b: 1 }) =>
        r && {
          l: r.left - s.left + r.width * f.l - c,
          t: r.top - s.top + r.height * f.t - c,
          r: r.left - s.left + r.width * f.r + c,
          b: r.top - s.top + r.height * f.b + c,
        };
      const avoid = [
        rel(el.querySelector("h1")?.getBoundingClientRect()),
        // the face: middle of the photo, upper part
        rel(el.querySelector(".poster-photo")?.getBoundingClientRect(), { l: 0.28, t: 0, r: 0.72, b: 0.62 }),
      ].filter(Boolean) as { l: number; t: number; r: number; b: number }[];
      for (let tries = 0; tries < 14; tries++) {
        const col = Math.floor((s.width * (0.1 + Math.random() * 0.8) - gx) / c);
        const row = Math.floor((s.height * (0.12 + Math.random() * 0.66)) / c);
        const x = gx + col * c;
        const y = row * c;
        const key = `${col}:${row}`;
        if (live.has(key) || avoid.some((a) => x < a.r && x + c > a.l && y < a.b && y + c > a.t)) continue;
        const cell = document.createElement("div");
        cell.className = "poster-cell";
        cell.style.width = cell.style.height = `${c}px`;
        cell.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        cells.append(cell);
        live.set(key, cell);
        requestAnimationFrame(() => cell.classList.add("is-on"));
        window.setTimeout(() => cell.classList.remove("is-on"), 1700);
        window.setTimeout(() => {
          cell.remove();
          live.delete(key);
        }, 2600);
        return;
      }
    };
    const scheduleCells = () => {
      window.clearTimeout(cellTimer);
      if (!running()) return;
      cellTimer = window.setTimeout(
        () => {
          const n = Math.random() < 0.6 ? 1 : 2;
          for (let i = 0; i < n && live.size < 3; i++) spawnOne();
          scheduleCells();
        },
        1500 + Math.random() * 1500,
      );
    };

    const sync = () => {
      if (running()) {
        scheduleCells();
        kick();
      } else {
        window.clearTimeout(cellTimer);
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
      window.clearTimeout(cellTimer);
      live.forEach((cell) => cell.remove());
    };
  }, []);

  // Build tie-in: when a live-build agent selects something in the hero, the grid cells under it
  // light up as if the cursor snapped to the grid (same timeline: the Director's selection event).
  useEffect(() => {
    const el = root.current;
    const layer = cellsRef.current;
    if (!el || !layer) return;
    const onSelect = (e: Event) => {
      const { el: target, color, ms } = (e as CustomEvent<LiveBuildSelectDetail>).detail;
      if (!el.contains(target)) return;
      const s = el.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      const c = cellSize(el);
      const gx = gridX();
      const x0 = Math.max(gx - c * Math.ceil(gx / c), Math.floor((t.left - s.left - gx) / c) * c + gx);
      const y0 = Math.max(0, Math.floor((t.top - s.top) / c) * c);
      const x1 = Math.min(s.width, Math.ceil((t.right - s.left - gx) / c) * c + gx);
      const y1 = Math.min(s.height, Math.ceil((t.bottom - s.top) / c) * c);
      if (x1 <= x0 || y1 <= y0) return;
      const snap = document.createElement("div");
      snap.className = "poster-snap";
      snap.style.setProperty("--c", color);
      snap.style.width = `${x1 - x0}px`;
      snap.style.height = `${y1 - y0}px`;
      snap.style.transform = `translate3d(${x0}px, ${y0}px, 0)`;
      layer.append(snap);
      requestAnimationFrame(() => snap.classList.add("is-on"));
      window.setTimeout(() => snap.classList.add("is-out"), ms + 450);
      window.setTimeout(() => snap.remove(), ms + 1200);
    };
    window.addEventListener(LIVEBUILD_SELECT, onSelect);
    return () => window.removeEventListener(LIVEBUILD_SELECT, onSelect);
  }, []);

  // Corner "+" marks sit exactly on grid intersections (static, so they show everywhere).
  useEffect(() => {
    const el = root.current;
    const marks = marksRef.current;
    if (!el || !marks) return;
    let frame = 0;
    const place = () => {
      const c = cellSize(el);
      const gx = gridX();
      const cols = Math.floor((el.clientWidth - gx) / c);
      const rows = Math.floor(el.clientHeight / c);
      const pts = [
        [gx + c, 2 * c],
        [gx + (cols - 1) * c, 2 * c],
        [gx + (cols - 1) * c, (rows - 1) * c],
        [gx + (cols - 2) * c, (rows - 1) * c],
      ];
      [...marks.children].forEach((m, i) => {
        const [x, y] = pts[i];
        (m as HTMLElement).style.transform = `translate3d(${x}px, ${y}px, 0)`;
      });
    };
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const goToWork = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (scrollToHash(lenis, "#work")) history.replaceState(null, "", "#work");
  };

  const letters = hero.giantWord.split("");
  const [first, last] = person.heroLines;

  return (
    <section
      ref={root}
      id="top"
      aria-labelledby="hero-title"
      className="poster-hero relative isolate overflow-hidden text-fg lg:h-svh lg:min-h-[40rem]"
    >
      {/* Layer 0 is the section's own background colour. */}

      {/* Layer 1 — design-canvas grid (+ mouse spotlight, live cells, build snaps) */}
      <div aria-hidden="true" className="poster-grid pointer-events-none absolute inset-0 -z-10">
        <div className="poster-grid-lines absolute inset-0" />
        <div ref={spotRef} className="poster-spot">
          <div ref={spotInnerRef} className="poster-spot-inner" />
        </div>
        <div ref={cellsRef} className="absolute inset-0" />
      </div>
      <div ref={marksRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden md:block">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="poster-mark" />
        ))}
      </div>

      {/* Layer 2 — accent glow behind the photo (+ faint film grain) */}
      <div aria-hidden="true" data-build="glow" className="poster-glow pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" className="poster-noise pointer-events-none absolute inset-0 -z-10" />

      {/* Layer 3 — giant word (behind the photo) · Layer 4 — the photo */}
      <div className="relative h-[27rem] sm:h-[32rem] md:h-[38rem] lg:absolute lg:inset-0 lg:h-auto">
        <div
          aria-hidden="true"
          className="ph-par absolute inset-x-0 top-[5.25rem] flex justify-center md:top-[5.5rem] lg:top-[10svh]"
          style={{ "--depth": DEPTH.word } as CSSVars}
        >
          {/* overflow-hidden = the mask the letters rise out of; padding keeps the round O's whole */}
          <p data-build="word" className="poster-word select-none overflow-hidden whitespace-nowrap font-poster uppercase">
            {letters.map((ch, i) => (
              <span key={i} data-letter className="inline-block">
                {ch}
              </span>
            ))}
          </p>
        </div>

        <div
          className="ph-par absolute inset-x-0 bottom-0 flex justify-center lg:pl-[22vw] xl:pl-0"
          style={{ "--depth": DEPTH.photo } as CSSVars}
        >
          <div className="relative">
            {/* soft accent glow right behind her (intensifies when the photo is revealed) */}
            <span aria-hidden="true" data-build="photo-glow" className="poster-photo-glow pointer-events-none absolute -inset-x-[18%] -top-[8%] bottom-0" />
            <picture data-build="photo" className="poster-photo-wrap relative block">
              <source srcSet={hero.photo.webp} type="image/webp" />
              {/* Plain <picture>: explicit WebP with a PNG fallback, preloaded above. */}
              <img
                src={hero.photo.png}
                alt={about.portraitAlt}
                width={hero.photo.width}
                height={hero.photo.height}
                fetchPriority="high"
                decoding="async"
                className="poster-photo block h-[20.5rem] w-auto max-w-none sm:h-[25rem] md:h-[30rem] lg:h-[74svh] lg:max-h-[54rem]"
              />
            </picture>
          </div>
        </div>
      </div>

      {/* Layer 3 — text column (the page's real h1) */}
      <div className="relative z-10 -mt-8 pb-14 sm:-mt-10 lg:absolute lg:inset-0 lg:mt-0 lg:flex lg:items-end lg:pb-[7svh] lg:pt-[var(--nav-h)] xl:pb-[9svh]">
        <div className="container-x">
          <div className="poster-text-shadow max-w-md xl:max-w-[30rem]">
            {/* On desktop these two can sit over the blue word, so they switch to the full text colour there (contrast). */}
            <p data-build="tag" className="label-mono text-muted lg:text-fg">
              {hero.tag}
            </p>
            <p data-build="hello" className="mt-4 font-script text-[clamp(2rem,4.2vw,3rem)] leading-none text-accent-text lg:text-fg">
              {hero.hello}
            </p>
            <h1
              id="hero-title"
              data-build="name"
              className="mt-2 text-[clamp(2.75rem,11vw,4.25rem)] font-bold uppercase leading-[0.9] tracking-[-0.04em] lg:text-[clamp(3.25rem,5.4vw,5.75rem)]"
            >
              <span className="block">{first}</span>{" "}
              <span className="block">
                {last}
                <span data-build="dot" className="inline-block text-accent-text">
                  .
                </span>
              </span>
            </h1>
            <p data-build="rest" className="mt-5 font-display text-xl font-semibold text-accent-text md:text-2xl">
              {hero.roleLine}
            </p>
            <p data-build="rest" className="mt-3 max-w-md text-base leading-relaxed text-muted md:text-lg xl:max-w-[30rem]">
              {hero.intro}
            </p>
            <div data-build="rest" className="mt-7">
              <Magnetic>
                <a
                  data-build="cta"
                  href="#work"
                  onClick={goToWork}
                  className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-on-accent shadow-[0_12px_40px_-12px_rgb(47_91_255/0.8)] transition-colors duration-300 hover:bg-[#2549e0]"
                >
                  <span>{hero.cta}</span>
                  <ArrowDownRight aria-hidden="true" className="size-4 transition-transform duration-500 ease-premium group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                </a>
              </Magnetic>
            </div>
            {/* Tablet / small desktop: stats sit under the CTA */}
            <Stats className="mt-9 xl:hidden" />
          </div>
        </div>
      </div>

      {/* Layer 5 — stats, sparkles, cursors, side label */}
      {/* right column uses the same side padding as the left column (--gx) */}
      <Stats className="absolute right-[var(--gx)] top-1/2 z-10 hidden -translate-y-1/4 flex-col gap-7 xl:flex" />

      <div
        aria-hidden="true"
        className="ph-par pointer-events-none absolute inset-0 z-20 text-accent-text"
        style={{ "--depth": DEPTH.deco } as CSSVars}
      >
        <span data-build="deco" className="absolute left-[16%] top-[8.5rem] block lg:left-[24%] lg:top-[30svh]">
          <Sparkle className="ph-float block size-5 lg:size-7" />
        </span>
        <span data-build="deco" className="absolute right-[9%] top-[6.5rem] block lg:right-[22%] lg:top-[17svh]">
          <Sparkle className="ph-float block size-7 text-fg lg:size-9" />
        </span>
        {/* the empty right zone: two quiet sparkles (idle agents also rest here after the build) */}
        <span data-build="deco" className="absolute right-[12%] top-[27svh] hidden xl:block" style={{ "--f": "-1s" } as CSSVars}>
          <Sparkle className="ph-float block size-4" />
        </span>
        <span data-build="deco" className="absolute right-[17%] top-[76svh] hidden xl:block" style={{ "--f": "-3s" } as CSSVars}>
          <Sparkle className="ph-float block size-5 text-fg opacity-60" />
        </span>
      </div>

      <p
        aria-hidden="true"
        data-build="deco"
        className="label-mono pointer-events-none absolute bottom-10 right-[clamp(1rem,1.6vw,2rem)] z-10 hidden text-muted [writing-mode:vertical-rl] lg:block"
      >
        {hero.sideLabel}
      </p>
    </section>
  );
}
