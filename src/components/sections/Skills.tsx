"use client";

import { ArrowUpRight } from "lucide-react";
import { useRef, useState } from "react";
import { projects, skillGroups, skillsCopy } from "@/data/content";
import { RevealHeading } from "@/components/ui/RevealHeading";
import { useReveal } from "@/lib/useReveal";
import { cn } from "@/lib/utils";
import { OPEN_PROJECT_EVENT } from "@/lib/events";

export function Skills() {
  const root = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  useReveal(root);

  const active = hovered ?? pinned;
  const matches = active ? projects.filter((p) => p.skills.includes(active)) : projects;

  return (
    <section ref={root} id="skills" aria-labelledby="skills-title" data-agent-section className="relative py-[clamp(6rem,14vw,12rem)]">
      <div className="container-x">
        <RevealHeading id="skills-title" index="03" eyebrow="Skills" agent>
          {skillsCopy.heading}
        </RevealHeading>
        <p data-reveal data-agent="type" className="mt-6 max-w-xl text-muted">
          {skillsCopy.hint}
        </p>

        <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Skill layers */}
          <div className="grid gap-4 lg:col-span-7" onMouseLeave={() => setHovered(null)}>
            {skillGroups.map((group) => (
              <div key={group.layer} data-reveal className="dot-grid rounded-2xl border border-line p-5 md:p-6">
                <div className="mb-4 flex items-center gap-3">
                  <h3 data-agent="type" className="font-display text-xl font-semibold tracking-tight">{group.layer}</h3>
                  <span aria-hidden="true" className="h-px flex-1 border-t border-dashed border-line" />
                </div>
                <ul className="flex flex-wrap gap-2">
                  {group.skills.map((skill) => {
                    const isActive = active === skill;
                    const used = projects.some((p) => p.skills.includes(skill));
                    return (
                      <li key={skill}>
                        <button
                          type="button"
                          aria-pressed={pinned === skill}
                          onMouseEnter={() => setHovered(skill)}
                          onFocus={() => setHovered(skill)}
                          onBlur={() => setHovered(null)}
                          onClick={() => {
                            setPinned((cur) => (cur === skill ? null : skill));
                            setHovered(null);
                          }}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-[background-color,color,border-color,transform] duration-500 ease-premium",
                            isActive
                              ? "scale-[1.04] border-accent bg-accent text-on-accent"
                              : "border-line bg-bg hover:border-accent",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn("size-1.5 rounded-full", used ? "bg-spark" : "bg-current opacity-30")}
                          />
                          {skill}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <p className="label-mono flex items-center gap-2 text-muted">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-spark" /> used in a featured project
            </p>
          </div>

          {/* Projects that light up */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <div className="flex items-baseline justify-between border-b border-line pb-4">
                <h3 className="label-mono text-muted">
                  Projects{active && <span className="text-accent-text"> · {active}</span>}
                </h3>
                <span className="label-mono text-muted" aria-live="polite">
                  {matches.length} {matches.length === 1 ? "project" : "projects"}
                </span>
              </div>
              <ul className="mt-2">
                {projects.map((p) => {
                  const on = !active || p.skills.includes(active);
                  return (
                    <li key={p.slug}>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent(OPEN_PROJECT_EVENT, { detail: p.slug }))}
                        className={cn(
                          "group flex min-h-16 w-full items-center gap-4 border-b border-line py-5 text-left transition-[opacity,transform] duration-700 ease-premium",
                          on ? "opacity-100" : "opacity-30",
                          active && on && "translate-x-2",
                        )}
                        aria-label={`${p.title}${active ? (on ? `, uses ${active}` : `, does not use ${active}`) : ""} — open case study`}
                      >
                        <span className="label-mono w-8 text-muted">{p.number}</span>
                        <span className="flex-1 font-display text-2xl font-semibold tracking-tight md:text-3xl">{p.title}</span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-2.5 rounded-full transition-colors duration-500",
                            active && on ? "bg-accent shadow-[0_0_0_6px_color-mix(in_oklab,var(--accent)_20%,transparent)]" : "bg-line",
                          )}
                        />
                        <ArrowUpRight aria-hidden="true" className="size-5 text-muted transition-transform duration-500 ease-premium group-hover:rotate-45" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {active && matches.length === 0 && <p className="label-mono mt-6 text-muted">{skillsCopy.noneLabel}</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
