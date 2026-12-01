"use client";

import { ArrowUp } from "lucide-react";
import { useLenis } from "@/components/providers/SmoothScroll";
import { Magnetic } from "./MagneticButton";

export function BackToTop() {
  const lenis = useLenis();
  return (
    <Magnetic>
      <button
        type="button"
        onClick={() => (lenis ? lenis.scrollTo(0, { duration: 2 }) : window.scrollTo({ top: 0 }))}
        className="inline-flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-5 text-sm font-medium transition-colors duration-500 hover:border-[#8aa5ff] hover:text-[#8aa5ff]"
      >
        Back to top <ArrowUp aria-hidden="true" className="size-4" />
      </button>
    </Magnetic>
  );
}
