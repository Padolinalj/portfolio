"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AnimatePresence, LayoutGroup } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { contact, projects, type Project } from "@/data/content";
import { gsap, useGSAP } from "@/lib/gsap";
import { isPlaceholder } from "@/lib/utils";
import { OPEN_PROJECT_EVENT } from "@/lib/events";
import { RevealHeading } from "@/components/ui/RevealHeading";
import { TiltCard, type TiltHandle } from "@/components/ui/TiltCard";
import { ProjectCover, ProjectLinks } from "@/components/ui/CaseStudy";
import { ProjectModal } from "@/components/ui/ProjectModal";
import { GithubIcon } from "@/components/ui/BrandIcons";


function ProjectCard({ project, onOpen }: { project: Project; onOpen: (p: Project) => void }) {
  const tilt = useRef<TiltHandle>(null);
  return (
    <article
      id={`project-${project.slug}`}
      data-agent="box"
      data-agent-label="Project card"
      className="group relative w-full shrink-0 lg:motion-safe:h-[min(70svh,44rem)] lg:motion-safe:w-[min(78vw,70rem)]"
    >
      <TiltCard ref={tilt} className="h-full">
        <div className="grid h-full overflow-hidden rounded-[1.75rem] border border-line bg-bg-elev md:grid-cols-[1fr_1.3fr]">
          <div className="flex flex-col justify-between gap-8 p-6 md:p-10">
            <div>
              <div className="flex items-start justify-between gap-4">
                <span
                  aria-hidden="true"
                  className="font-display text-[clamp(4.5rem,9vw,9rem)] font-bold leading-[0.8] tracking-[-0.06em] text-transparent [-webkit-text-stroke:1.5px_var(--fg)] transition-colors duration-700 ease-premium group-hover:text-accent group-hover:[-webkit-text-stroke-color:var(--accent)]"
                >
                  {project.number}
                </span>
                <span className="label-mono rounded-full border border-line px-3 py-1.5 text-muted">
                  {project.label} · {project.year}
                </span>
              </div>
              <h3 data-agent="type" data-agent-label="Title" className="text-display-md mt-6 font-semibold">
                {project.title}
              </h3>
              <p data-agent="type" className="mt-4 max-w-md text-muted md:text-lg">{project.summary}</p>
            </div>
            <div className="grid gap-6">
              <ul className="flex flex-wrap gap-2" aria-label="Technologies">
                {project.skills.slice(0, 6).map((s) => (
                  <li key={s} className="label-mono rounded-full bg-bg px-3 py-1.5">
                    {s}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <Link
                  href={`/projects/${project.slug}`}
                  scroll={false}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    tilt.current?.reset();
                    onOpen(project);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 font-medium text-accent-text after:absolute after:inset-0 after:rounded-[1.75rem] after:content-['']"
                >
                  <span>View case study</span>
                  <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-500 ease-premium group-hover:translate-x-1" />
                  <span className="sr-only">: {project.title}</span>
                </Link>
                {/* Sits above the card-wide case-study link (z-10) so it stays clickable on its own. */}
                <ProjectLinks project={project} className="relative z-10" />
              </div>
            </div>
          </div>
          <ProjectCover
            project={project}
            className="order-first aspect-[16/11] md:order-none md:aspect-auto md:h-full"
            sizes="(min-width: 768px) 56vw, 100vw"
          />
        </div>
      </TiltCard>
    </article>
  );
}

export function Projects() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Project | null>(null);
  const pushed = useRef(false);

  // Horizontal pinned scroll on desktop only (vertical stack on mobile and for reduced motion).
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const el = track.current;
        if (!el) return;
        const distance = () => Math.max(0, el.scrollWidth - window.innerWidth);
        gsap.to(el, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: "[data-pin]",
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
            anticipatePin: 1,
          },
        });
        gsap.fromTo(
          "[data-track-progress]",
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: { trigger: "[data-pin]", start: "top top", end: () => `+=${distance()}`, scrub: true, invalidateOnRefresh: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  const open = useCallback((p: Project) => {
    setActive(p);
    // Give the modal a real, shareable URL without leaving the page.
    window.history.pushState({ ljModal: p.slug }, "", `/projects/${p.slug}`);
    pushed.current = true;
  }, []);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back(); // the popstate listener below clears `active`
    } else {
      setActive(null);
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      pushed.current = false;
      setActive(null);
    };
    const onOpen = (e: Event) => {
      const slug = (e as CustomEvent<string>).detail;
      const p = projects.find((x) => x.slug === slug);
      if (p) open(p);
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener(OPEN_PROJECT_EVENT, onOpen);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener(OPEN_PROJECT_EVENT, onOpen);
    };
  }, [open]);

  return (
    <section ref={section} id="work" aria-labelledby="work-title" data-agent-section className="relative">
      <LayoutGroup>
        <div data-pin className="relative overflow-hidden py-[clamp(5rem,10vw,8rem)] lg:motion-safe:flex lg:motion-safe:h-svh lg:motion-safe:items-center lg:motion-safe:py-0">
          <div
            ref={track}
            className="container-x flex flex-col gap-6 md:gap-8 lg:motion-safe:w-max lg:motion-safe:max-w-none lg:motion-safe:flex-row lg:motion-safe:items-stretch lg:motion-safe:pr-[8vw]"
          >
            <div className="flex shrink-0 flex-col justify-between gap-8 pb-6 lg:motion-safe:w-[min(34vw,30rem)] lg:motion-safe:pb-0">
              <RevealHeading id="work-title" index="02" eyebrow="Projects" agent>
                Projects I&apos;ve worked on
              </RevealHeading>
              <div className="grid gap-4">
                <p data-agent="type" className="max-w-sm text-muted">
                  Three projects from school, from our capstone to group requirements. Click a card to see how we built it and what I worked on.
                </p>
                <span className="label-mono hidden items-center gap-2 text-muted lg:motion-safe:inline-flex">
                  Scroll for more <ArrowRight aria-hidden="true" className="size-3.5" />
                </span>
              </div>
            </div>

            {projects.map((p) => (
              <ProjectCard key={p.slug} project={p} onOpen={open} />
            ))}

            <div className="flex shrink-0 flex-col justify-center gap-6 rounded-[1.75rem] border border-dashed border-line p-8 lg:motion-safe:w-[min(30vw,24rem)]">
              <p data-agent="type" className="font-display text-3xl font-semibold leading-tight">More in the works.</p>
              <p data-agent="type" className="text-muted">New builds land on GitHub first.</p>
              {isPlaceholder(contact.github) ? (
                <span className="label-mono text-muted">Add your GitHub link in content.ts</span>
              ) : (
                <a
                  href={contact.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-line px-5 font-medium transition-colors hover:border-accent hover:text-accent-text"
                >
                  <GithubIcon className="size-4" /> GitHub <ArrowUpRight aria-hidden="true" className="size-4" />
                </a>
              )}
            </div>
          </div>

          <div aria-hidden="true" className="absolute inset-x-[clamp(1rem,4vw,4rem)] bottom-8 hidden h-px bg-line lg:motion-safe:block">
            <div data-track-progress className="h-full origin-left bg-accent" />
          </div>
        </div>

        <AnimatePresence>{active && <ProjectModal key={active.slug} project={active} onClose={close} />}</AnimatePresence>
      </LayoutGroup>
    </section>
  );
}
