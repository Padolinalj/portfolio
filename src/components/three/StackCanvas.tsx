"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useMediaQuery, useReducedMotion } from "@/lib/hooks";
import { StackFallback } from "./StackFallback";
import { hasWebGL } from "@/lib/webgl";

const StackScene = dynamic(() => import("./StackScene"), {
  ssr: false,
  loading: () => null,
});

class SceneBoundary extends Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}


/**
 * Lazy-loads the three.js stack once the browser is idle, pauses it when the
 * hero is off-screen and falls back to a static SVG without WebGL.
 */
export function StackCanvas({ progress }: { progress: React.RefObject<number> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"pending" | "3d" | "fallback">("pending");
  const [active, setActive] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const lite = useMediaQuery("(max-width: 767px), (pointer: coarse)");
  const still = useReducedMotion();
  const { theme } = useTheme();

  // Decide 3D vs fallback after the page is idle (keeps first paint fast).
  useEffect(() => {
    const decide = () => setMode(hasWebGL() ? "3d" : "fallback");
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(decide, { timeout: 1800 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(decide, 600);
    return () => clearTimeout(id);
  }, []);

  // Pause rendering while the hero is off-screen.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fallback = <StackFallback className="h-full w-full text-fg" />;
  const showSvg = mode !== "3d" || !loaded;

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden="true">
      <div
        className="absolute inset-0 flex items-center justify-center p-[8%] transition-opacity duration-1000 ease-premium"
        style={{ opacity: showSvg ? 1 : 0 }}
      >
        <div className="aspect-[400/420] h-full max-h-[34rem] max-w-full">{fallback}</div>
      </div>
      {mode === "3d" && (
        <div className="absolute inset-0 transition-opacity duration-1000 ease-premium" style={{ opacity: loaded ? 1 : 0 }}>
          <SceneBoundary fallback={<div className="flex h-full items-center justify-center p-[8%]">{fallback}</div>}>
            <StackScene
              progress={progress}
              lite={lite}
              still={still}
              active={active}
              dark={theme === "dark"}
              onReady={() => setLoaded(true)}
            />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}
