import { Director } from "./director";

/**
 * Starts the live-build effect on the current page. Returns a cleanup function.
 * Does nothing with reduced motion, or when no [data-agent] targets exist.
 */
export function startLiveBuild(): () => void {
  if (typeof window === "undefined") return () => {};
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  let director: Director | null = null;
  try {
    director = Director.create();
    director?.start();
  } catch (err) {
    // Never leave content hidden because of this effect.
    director?.destroy();
    director = null;
    if (process.env.NODE_ENV !== "production") console.warn("[liveBuild] disabled:", err);
  }
  return () => director?.destroy();
}
