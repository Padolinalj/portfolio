"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { about } from "@/data/content";
import { RevealHeading } from "@/components/ui/RevealHeading";
import { useReveal } from "@/lib/useReveal";
import { gsap, useGSAP, MOTION_OK } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { createTerminalBuild } from "@/effects/liveBuild/terminalBuild";
import "@/effects/liveBuild/liveBuild.css";
import "./about.css";

type LayerId = (typeof about.stack)[number]["id"];
type CSSVars = React.CSSProperties & Record<`--${string}`, string | number>;

/** Paragraph 2 with each slab's phrase wrapped, so hovering a slab lights up the matching words. */
function LinkedBio({ text, active }: { text: string; active: LayerId | null }) {
  const phrases = about.stack.map((l) => l.phrase);
  const parts = text.split(new RegExp(`(${phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`));
  return (
    <>
      {parts.map((part, i) => {
        const layer = about.stack.find((l) => l.phrase === part);
        return layer ? (
          <span key={i} className={cn("bio-link", active === layer.id && "is-active")}>
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

function Stack({ active, setActive }: { active: LayerId | null; setActive: (id: LayerId | null) => void }) {
  const stage = useRef<HTMLDivElement>(null);

  // Scroll-linked explode (scrubbed). Without motion the CSS default (--explode: 1) stays.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          stage.current,
          { "--explode": 0 },
          {
            "--explode": 1,
            ease: "none",
            scrollTrigger: { trigger: stage.current, start: "top 85%", end: "center 45%", scrub: 0.6 },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: stage },
  );

  // Packets pause off-screen / in a hidden tab. Desktop: tilt toward the mouse (max 6°, lerped).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let visible = false;
    const syncPause = () => el.classList.toggle("is-paused", !visible || document.hidden);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      syncPause();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", syncPause);

    const tiltOk = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;
    const tick = () => {
      raf = 0;
      cur.x += (target.x - cur.x) * 0.1;
      cur.y += (target.y - cur.y) * 0.1;
      el.style.setProperty("--tx", `${(-cur.y * 6).toFixed(2)}deg`);
      el.style.setProperty("--ty", `${(cur.x * 6).toFixed(2)}deg`);
      if (Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.002) raf = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (!visible || e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      target.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      target.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    if (tiltOk) window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", syncPause);
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <figure className="w-full">
      <div ref={stage} className="stk">
        <div className="stk-scene">
          <div className="stk-tilt">
            <div className="stk-iso">
              {about.stack.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  data-layer={l.id}
                  aria-label={`${l.name} layer: ${l.tech}`}
                  aria-describedby={`stk-tip-${l.id}`}
                  onPointerEnter={() => setActive(l.id)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(l.id)}
                  onBlur={() => setActive(null)}
                  className={cn("stk-slab", active === l.id && "is-active")}
                  style={{ "--i": i } as CSSVars}
                >
                  <span className="stk-slab-code">{l.name}</span>
                  <span className="stk-chips" aria-hidden="true">
                    {l.chips.map((c) => (
                      <span key={c} className="stk-chip">
                        {c}
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="stk-overlay">
          {/* request flowing up: DB → API → App */}
          {[0, 1].map((i) => (
            <span key={i} aria-hidden="true" className="stk-wire" style={{ "--i": i } as CSSVars}>
              <span className="stk-packet" style={{ "--i": i } as CSSVars} />
            </span>
          ))}
          {about.stack.map((l, i) => (
            <div key={l.id} className={cn("stk-label text-muted", active === l.id && "is-active")} style={{ "--i": i } as CSSVars}>
              <span aria-hidden="true" className="stk-label-line" />
              <span className="stk-label-text">
                <span className="label-mono">{l.name}</span>
                <span className="stk-label-sub text-xs text-muted">{l.tech}</span>
                <span id={`stk-tip-${l.id}`} className="stk-label-tip">
                  {l.tip}
                </span>
              </span>
            </div>
          ))}
          <div aria-hidden="true" className="absolute right-0 top-0 flex items-center gap-3 text-muted">
            <span className="h-px w-8 bg-current opacity-50" />
            <span className="label-mono">My stack</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-muted">
        <span className="label-mono">What I used in WashHub PH</span>
        {/* Phones: the label column beside the stack is too narrow for the subtitles, so they sit here. */}
        <dl className="mt-5 grid gap-3 md:hidden">
          {[...about.stack].reverse().map((l) => (
            <div key={l.id} className="border-l-2 border-accent pl-3">
              <dt className="label-mono text-fg">{l.name}</dt>
              <dd className="mt-1 text-sm">{l.tech}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}

function WhoAmI() {
  const card = useRef<HTMLDivElement>(null);
  const w = about.whoami;
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    return createTerminalBuild(el);
  }, []);
  return (
    <div ref={card} className="term max-w-[40rem]" data-reveal>
      <div className="term-bar" aria-hidden="true">
        <i style={{ background: "#ff5f57" }} />
        <i style={{ background: "#febc2e" }} />
        <i style={{ background: "#28c840" }} />
        <span>{w.title}</span>
      </div>
      <div className="term-body">
        <p data-term-line>
          <span className="term-prompt" aria-hidden="true">
            $
          </span>
          {w.command}
        </p>
        <dl className="grid gap-2">
          {w.rows.map((r) => (
            <div key={r.key} data-term-line className="term-row">
              <dt className="term-key">{r.key}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
          <div data-term-line className="term-row">
            <dt className="term-key">status</dt>
            <dd>
              <span data-term-after aria-hidden="true" className="term-ok" />
              {w.status}
              <span data-term-caret aria-hidden="true" className="term-caret" />
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

export function About() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState<LayerId | null>(null);
  useReveal(root);

  return (
    <section ref={root} id="about" aria-labelledby="about-title" data-agent-section className="relative py-[clamp(6rem,14vw,12rem)]">
      {/* Desktop: text + terminal left (cols 1–6), stack right (cols 7–12) centred on the headline + bio.
          Tablet/mobile (natural order): headline + bio → stack → terminal. */}
      <div className="container-x grid gap-x-10 gap-y-12 lg:grid-cols-12">
        <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1">
          <RevealHeading id="about-title" index="01" eyebrow="About" agent>
            {about.heading}
          </RevealHeading>

          <div className="mt-10 grid max-w-[65ch] gap-6 text-lg leading-relaxed text-muted md:text-xl">
            <p data-reveal data-agent="type" className="text-fg">
              {about.paragraphs[0]}
            </p>
            <p data-reveal data-agent="type">
              <LinkedBio text={about.paragraphs[1]} active={active} />
            </p>
          </div>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:self-center">
          <Stack active={active} setActive={setActive} />
        </div>

        <div className="lg:col-span-6 lg:col-start-1 lg:row-start-2">
          <WhoAmI />
        </div>
      </div>
    </section>
  );
}
