"use client";

import { ArrowUpRight, FileText } from "lucide-react";
import { useEffect, useRef } from "react";
import { contact, contactCopy } from "@/data/content";
import { isPlaceholder } from "@/lib/utils";
import { useReveal } from "@/lib/useReveal";
import { CopyEmail } from "@/components/ui/CopyEmail";
import { Magnetic } from "@/components/ui/MagneticButton";
import { GithubIcon, LinkedinIcon } from "@/components/ui/BrandIcons";

/** Headline whose letters lift and turn cobalt near the pointer (mouse or finger). */
function ReactiveHeadline({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const chars = Array.from(el.querySelectorAll<HTMLElement>("[data-c]"));
    let frame = 0;
    let px = -9999;
    let py = -9999;

    const paint = () => {
      const radius = Math.max(140, window.innerWidth * 0.14);
      for (const c of chars) {
        const r = c.getBoundingClientRect();
        const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
        const p = Math.max(0, 1 - d / radius);
        c.style.setProperty("--p", (p * p).toFixed(3));
      }
    };
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    };
    const leave = () => {
      px = py = -9999;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    };
    const section = el.closest("section") ?? el;
    section.addEventListener("pointermove", move as EventListener, { passive: true });
    section.addEventListener("pointerdown", move as EventListener, { passive: true });
    section.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener("pointermove", move as EventListener);
      section.removeEventListener("pointerdown", move as EventListener);
      section.removeEventListener("pointerleave", leave);
    };
  }, []);

  const words = text.split(" ");
  return (
    <h2 ref={ref} id="contact-title" aria-label={text} data-agent="type" className="text-section font-bold">
      {words.map((w, wi) => (
        <span key={wi} aria-hidden="true" className="inline-block whitespace-nowrap">
          {w.split("").map((ch, ci) => (
            <span key={ci} data-c className="reactive-char inline-block">
              {ch}
            </span>
          ))}
          {wi < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
      <span aria-hidden="true" className="text-spark">
        .
      </span>
    </h2>
  );
}

export function Contact() {
  const root = useRef<HTMLElement>(null);
  useReveal(root);

  const socials = [
    { label: "GitHub", href: contact.github, icon: <GithubIcon className="size-5" /> },
    { label: "LinkedIn", href: contact.linkedin, icon: <LinkedinIcon className="size-5" /> },
    { label: "Curriculum Vitae", href: contact.resume, icon: <FileText aria-hidden="true" className="size-5" /> },
  ];

  return (
    <section ref={root} id="contact" aria-labelledby="contact-title" data-agent-section className="dot-grid relative overflow-hidden border-t border-line py-[clamp(6rem,14vw,12rem)]">
      <div className="container-x">
        <p data-reveal className="label-mono mb-8 flex items-center gap-3 text-muted">
          <span className="text-accent-text">06</span>
          <span aria-hidden="true" className="h-px w-12 bg-current" />
          {contactCopy.eyebrow}
        </p>
        <ReactiveHeadline text={contactCopy.headline} />

        <div className="mt-8 grid gap-10 md:grid-cols-2 md:items-end md:mt-10">
          <div data-reveal className="grid gap-6">
            <p data-agent="type" className="max-w-md text-lg text-muted">{contactCopy.body}</p>
            <div className="flex flex-wrap items-center gap-3">
              {!isPlaceholder(contact.email) && (
                <Magnetic>
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-medium text-on-accent"
                  >
                    Email me <ArrowUpRight aria-hidden="true" className="size-4" />
                  </a>
                </Magnetic>
              )}
              <CopyEmail email={contact.email} />
            </div>
          </div>

          <ul data-reveal className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line">
            {socials.map((s) => {
              const missing = isPlaceholder(s.href);
              const inner = (
                <>
                  <span className="flex items-center gap-4">
                    {s.icon}
                    <span className="font-display text-xl font-semibold">{s.label}</span>
                  </span>
                  <ArrowUpRight aria-hidden="true" className="size-5 transition-transform duration-500 ease-premium group-hover:rotate-45" />
                </>
              );
              return (
                <li key={s.label} className="bg-bg">
                  {missing ? (
                    <span className="flex min-h-16 items-center justify-between px-5 text-muted">{inner}</span>
                  ) : (
                    <a
                      href={s.href}
                      target={s.href === contact.resume ? undefined : "_blank"}
                      rel={s.href === contact.resume ? undefined : "noopener noreferrer"}
                      download={s.href === contact.resume ? "Padolina-CV.pdf" : undefined}
                      className="group flex min-h-16 items-center justify-between px-5 transition-colors duration-500 hover:bg-accent hover:text-on-accent"
                    >
                      {inner}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
