import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { projects } from "@/data/content";
import { CaseStudyBody, ProjectCover } from "@/components/ui/CaseStudy";
import { Footer } from "@/components/sections/Footer";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) return {};
  return {
    title: `${project.title} — Case study`,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: { title: `${project.title} — Case study`, description: project.summary, url: `/projects/${project.slug}` },
  };
}

export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const index = projects.findIndex((p) => p.slug === slug);
  if (index === -1) notFound();
  const project = projects[index];
  const next = projects[(index + 1) % projects.length];

  return (
    <>
      <main id="main" tabIndex={-1} className="pb-[clamp(5rem,10vw,8rem)] pt-28 md:pt-36">
        <article className="container-x">
          <Link href="/#work" className="label-mono inline-flex min-h-11 items-center gap-2 text-muted transition-colors hover:text-accent-text">
            <ArrowLeft aria-hidden="true" className="size-4" /> All work
          </Link>
          <header className="mt-8 grid gap-6 md:grid-cols-[auto_1fr] md:items-end md:gap-12">
            <span
              aria-hidden="true"
              className="font-display text-[clamp(5rem,14vw,12rem)] font-bold leading-[0.78] tracking-[-0.06em] text-transparent [-webkit-text-stroke:1.5px_var(--fg)]"
            >
              {project.number}
            </span>
            <div>
              <p className="label-mono text-accent-text">
                {project.label} · {project.year}
              </p>
              <h1 className="text-display-lg mt-3 font-semibold">{project.title}</h1>
              <p className="mt-4 max-w-2xl text-lg text-muted md:text-xl">{project.summary}</p>
            </div>
          </header>

          <ProjectCover
            project={project}
            priority
            className="mt-12 aspect-[16/10] w-full rounded-[1.75rem] md:aspect-[21/9]"
            sizes="(min-width: 1920px) 112rem, 100vw"
          />

          <div className="mt-16">
            <CaseStudyBody project={project} />
          </div>

          <Link
            href={`/projects/${next.slug}`}
            className="group mt-24 flex items-center justify-between gap-6 border-t border-line pt-10"
          >
            <span>
              <span className="label-mono text-muted">Next project</span>
              <span className="text-display-md mt-2 block font-semibold transition-colors duration-500 group-hover:text-accent-text">
                {next.title}
              </span>
            </span>
            <span className="grid size-14 shrink-0 place-items-center rounded-full border border-line transition-transform duration-700 ease-premium group-hover:translate-x-2 group-hover:border-accent">
              <ArrowRight aria-hidden="true" className="size-5" />
            </span>
          </Link>
        </article>
      </main>
      <Footer />
    </>
  );
}
