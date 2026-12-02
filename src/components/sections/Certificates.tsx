"use client";

import { ArrowUpRight, Plus } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { certificates } from "@/data/content";
import { RevealHeading } from "@/components/ui/RevealHeading";
import { useReveal } from "@/lib/useReveal";

export function Certificates() {
  const root = useRef<HTMLElement>(null);
  useReveal(root);

  return (
    <section ref={root} id="certificates" aria-labelledby="certs-title" data-agent-section className="relative pb-[clamp(6rem,14vw,12rem)]">
      <div className="container-x">
        <RevealHeading id="certs-title" index="05" eyebrow="Achievements" agent>
          {certificates.heading}
        </RevealHeading>
        <p data-reveal data-agent="type" className="mt-6 max-w-xl text-muted">
          {certificates.intro}
        </p>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {certificates.items.map((c, i) => {
            const placeholder = !c.href;
            const inner = (
              <>
                {c.image && (
                  <div className="relative -mx-2 -mt-2 mb-5 aspect-[4/3] overflow-hidden rounded-[1rem] border border-line bg-white">
                    <Image
                      src={c.image}
                      alt={`${c.title} certificate — ${c.issuer}, ${c.year}`}
                      fill
                      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                      className="object-contain p-1.5 transition-transform duration-700 ease-premium group-hover:scale-[1.03]"
                    />
                  </div>
                )}
                <div className="flex items-start justify-between">
                  <span className="label-mono text-muted">Cert. 0{i + 1}</span>
                  <span className="grid size-11 place-items-center rounded-full border border-line transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent">
                    {placeholder ? <Plus aria-hidden="true" className="size-5" /> : <ArrowUpRight aria-hidden="true" className="size-5" />}
                  </span>
                </div>
                <div className={c.image ? "mt-4" : undefined}>
                  <h3 data-agent="type" data-agent-label="Title" className="font-display text-2xl font-semibold tracking-tight">
                    {c.title}
                  </h3>
                  <p data-agent="type" className="mt-2 text-muted">
                    {c.issuer} · {c.year}
                  </p>
                </div>
              </>
            );
            const cls = `group flex h-full flex-col rounded-[1.5rem] border p-6 transition-colors duration-500 ease-premium ${
              c.image ? "" : "aspect-[4/3] justify-between"
            }`;
            return (
              <li key={i} data-reveal>
                {placeholder ? (
                  <div className={`${cls} dot-grid border-dashed border-line`}>{inner}</div>
                ) : (
                  <a href={c.href} target="_blank" rel="noopener noreferrer" className={`${cls} border-line bg-bg-elev hover:border-accent`}>
                    {inner}
                  </a>
                )}
              </li>
            );
          })}
        </ul>

        {certificates.more && (
          <div data-reveal className="mt-10">
            <a
              href={certificates.more.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-6 font-medium transition-colors duration-500 hover:border-accent hover:text-accent-text"
            >
              {certificates.more.label}
              <ArrowUpRight aria-hidden="true" className="size-4" />
              <span className="sr-only">(Google Drive, opens in a new tab)</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
