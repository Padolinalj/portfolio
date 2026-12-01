"use client";

import { RotateCcw } from "lucide-react";
import { LIVEBUILD_REPLAY } from "@/effects/liveBuild/events";

/** Small footer control: replays the hero "live build" intro. Hidden with reduced motion. */
export function ReplayIntro() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(LIVEBUILD_REPLAY))}
      className="label-mono inline-flex min-h-11 items-center gap-2 text-paper/70 transition-colors hover:text-paper motion-reduce:hidden"
    >
      <RotateCcw aria-hidden="true" className="size-3.5" />
      Replay intro
    </button>
  );
}
