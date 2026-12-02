"use client";

import Image from "next/image";
import { motion } from "motion/react";
import type { Project } from "@/data/content";
import { cn } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";
import { GithubIcon } from "./BrandIcons";

export const coverBg: Record<Project["accent"], string> = {
  cobalt: "bg-[#2f5bff]",
  tangerine: "bg-[#ff7a1a]",
  ink: "bg-[#0e1116]",
};

/** The project cover. `layoutId` links the card and the case study for the shared-element transition. */
export function ProjectCover({ project, priority, className, sizes }: { project: Project; priority?: boolean; className?: string; sizes: string }) {
  return (
    <motion.div
      layoutId={`cover-${project.slug}`}
      className={cn("relative overflow-hidden", coverBg[project.accent], className)}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    >
      <Image
        src={project.cover}
        alt={project.coverAlt}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
        unoptimized={project.cover.endsWith(".svg")}
      />
    </motion.div>
  );
}

/** External links of a project (GitHub repo, live site…). Renders nothing when there are none. */
export function ProjectLinks({ project, className }: { project: Project; className?: string }) {
  if (!project.links?.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label={`${project.title} links`}>
      {project.links.map((l) => {
        const isGithub = l.href.includes("github.com");
        return (
          <li key={l.href}>
            <a
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium transition-colors hover:border-accent hover:text-accent-text"
            >
              {isGithub ? <GithubIcon className="size-4" /> : null}
              <span>{l.label}</span>
              <ArrowUpRight aria-hidden="true" className="size-4" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Body of a case study, shared by the modal and the full /projects/[slug] page. */
export function CaseStudyBody({ project }: { project: Project }) {
  return (
    <div className="grid gap-12 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <h3 className="label-mono text-accent-text">Overview</h3>
        <p className="mt-4 text-lg leading-relaxed md:text-xl">{project.overview}</p>

        <h3 className="label-mono mt-12 text-accent-text">Highlights</h3>
        <ul className="mt-4 grid gap-3">
          {project.highlights.map((h) => (
            <li key={h} className="flex gap-3 border-b border-line pb-3 text-muted">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-spark" />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-5">
        <h3 className="label-mono text-accent-text">The stack, exploded</h3>
        <ol className="mt-4 grid gap-3">
          {[...project.stack].reverse().map((layer) => (
            <li key={layer.layer} className="rounded-2xl border border-line bg-bg-elev p-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-semibold">{layer.layer}</span>
                <span aria-hidden="true" className="h-px flex-1 translate-y-px border-t border-dashed border-line mx-4" />
                <span className="label-mono text-muted">{layer.items.length}</span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {layer.items.map((item) => (
                  <li key={item} className="rounded-full border border-line px-3 py-1 text-sm">
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-line pt-6">
          <div>
            <dt className="label-mono text-muted">Year</dt>
            <dd className="mt-1 font-display text-lg">{project.year}</dd>
          </div>
          <div>
            <dt className="label-mono text-muted">Role</dt>
            <dd className="mt-1 font-display text-lg leading-snug">{project.role}</dd>
          </div>
          {project.team?.length ? (
            <div className="col-span-2">
              <dt className="label-mono text-muted">Team</dt>
              <dd>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {project.team.map((name) => {
                    const me = /\(me\)\s*$/i.test(name);
                    return (
                      <li
                        key={name}
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm",
                          me ? "border-accent text-accent-text" : "border-line",
                        )}
                      >
                        {me ? name.replace(/\s*\(me\)\s*$/i, "") : name}
                        {me && <span className="label-mono ml-1.5 opacity-80">(me)</span>}
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </div>
          ) : null}
        </dl>
        <ProjectLinks project={project} className="mt-6" />
      </div>
    </div>
  );
}
