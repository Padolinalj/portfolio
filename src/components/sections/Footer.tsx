import { footer, person } from "@/data/content";
import { BackToTop } from "@/components/ui/BackToTop";
import { ReplayIntro } from "@/components/ui/ReplayIntro";

export function Footer() {
  return (
    <footer id="site-footer" className="relative overflow-hidden border-t border-line bg-ink pt-16 text-paper">
      <div className="container-x">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div className="grid gap-2">
            <p className="font-display text-xl font-semibold">{person.fullName}</p>
            <p className="label-mono text-paper/70">{person.role}</p>
          </div>
          <BackToTop />
        </div>

        <p
          aria-hidden="true"
          className="mt-16 select-none font-display text-[clamp(6rem,30vw,28rem)] font-bold leading-[0.75] tracking-[-0.07em] text-paper/[0.07]"
        >
          {person.initials}
          <span className="text-[#ff7a1a]/60">.</span>
        </p>

        <div className="flex flex-wrap justify-between gap-4 border-t border-paper/15 py-6 text-paper/70">
          <p className="label-mono">
            © {new Date().getFullYear()} {person.fullName} · {footer.note}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <ReplayIntro />
            <p className="label-mono">{footer.stackNote}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
