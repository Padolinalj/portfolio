"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { hasWebGL } from "@/lib/webgl";
import { useFinePointer, useReducedMotion } from "@/lib/hooks";
import type { ScanInput } from "./ScanPortraitScene";

const ScanPortraitScene = dynamic(() => import("./ScanPortraitScene"), { ssr: false, loading: () => null });

class SceneBoundary extends Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type Props = {
  /** transparent cut-out photo (see README: "Swapping the profile photo") */
  photoUrl: string;
  /** optional height map; without it the relief comes from photo brightness */
  depthUrl?: string;
  alt: string;
  caption?: React.ReactNode;
  className?: string;
};

/**
 * Interactive 3D profile picture. Shows a technical "scan" of the photo
 * (relief + scan grid + normals + bounding box + floor grid) that morphs into
 * the real flat photo on hover (mouse) or tap (touch), and back.
 *
 * Plain photo instead when: reduced motion is on, WebGL is missing, or loading fails.
 */
export function ScanPortrait({ photoUrl, depthUrl, alt, caption, className }: Props) {
  const frame = useRef<HTMLButtonElement>(null);
  const input = useRef<ScanInput>({ target: 0, pointer: { x: 0, y: 0 } });
  const lastPointer = useRef("mouse");
  const [mode, setMode] = useState<"pending" | "3d" | "photo">("pending");
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const show3d = mode === "3d" && !reduced;
  const revealed = hover || pinned;

  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setMode("photo"), []);

  // Decide 3D vs photo when the frame nears the viewport; render only while visible.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        setMode(hasWebGL() ? "3d" : "photo");
      },
      { rootMargin: "400px 0px" },
    );
    const visible = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting));
    near.observe(el);
    visible.observe(el);
    return () => {
      near.disconnect();
      visible.disconnect();
    };
  }, []);

  useEffect(() => {
    input.current.target = revealed ? 1 : 0;
  }, [revealed]);

  // Subtle parallax: the scan leans towards the cursor anywhere on the page.
  useEffect(() => {
    if (!show3d || !fine) return;
    const onMove = (e: PointerEvent) => {
      const el = frame.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      input.current.pointer = {
        x: clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 1.5)),
        y: clamp((e.clientY - (r.top + r.height / 2)) / (r.height * 1.5)),
      };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [show3d, fine]);

  const photo = (
    <Image
      src={photoUrl}
      alt=""
      fill
      unoptimized
      loading="eager"
      sizes="(min-width: 1280px) 26rem, 22rem"
      className="object-cover"
    />
  );

  return (
    <figure className={cn("mx-auto w-full", className)}>
      <button
        ref={frame}
        type="button"
        aria-pressed={revealed}
        aria-label={`${alt}. ${revealed ? "Showing the photo" : "Showing the 3D scan"}; press to switch.`}
        onPointerEnter={(e) => e.pointerType !== "touch" && setHover(true)}
        onPointerLeave={(e) => e.pointerType !== "touch" && setHover(false)}
        onPointerDown={(e) => (lastPointer.current = e.pointerType)}
        onClick={(e) => {
          // Touch: tap toggles. Keyboard (detail 0): Enter/Space toggles. Mouse: hover handles it.
          if (lastPointer.current === "touch" || e.detail === 0) setPinned((p) => !p);
        }}
        className="group relative block aspect-square w-full cursor-pointer overflow-hidden rounded-[2rem] bg-[#05080b] ring-1 ring-[#00E5FF]/25 [-webkit-tap-highlight-color:transparent] focus-visible:outline-offset-4"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(0,229,255,0.16),transparent_62%)]"
        />

        {show3d ? (
          <span aria-hidden="true" className="absolute inset-0 transition-opacity duration-700 ease-premium" style={{ opacity: ready ? 1 : 0 }}>
            <SceneBoundary fallback={photo}>
              <ScanPortraitScene
                photoUrl={photoUrl}
                depthUrl={depthUrl}
                input={input}
                active={active}
                onReady={onReady}
                onError={onError}
              />
            </SceneBoundary>
          </span>
        ) : (
          mode !== "pending" || reduced ? (
            <span aria-hidden="true" className="absolute inset-0">
              {photo}
            </span>
          ) : null
        )}

        {/* HUD */}
        {show3d && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-[#00E5FF]/70">
            {["left-4 top-4 border-l border-t", "right-4 top-4 border-r border-t", "bottom-4 left-4 border-b border-l", "bottom-4 right-4 border-b border-r"].map(
              (c) => (
                <span key={c} className={`absolute size-4 border-[#00E5FF]/60 ${c}`} />
              ),
            )}
            <span className="absolute left-10 top-[1.15rem]">Scan · 128²</span>
            <span className="absolute right-10 top-[1.15rem] transition-opacity duration-500">{revealed ? "RGB" : "Depth"}</span>
            {!ready && <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center animate-pulse">Initialising scan…</span>}
          </span>
        )}
      </button>

      <figcaption className="mt-4 flex items-center justify-between gap-4 text-muted">
        <span className="label-mono inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn("size-1.5 rounded-full transition-colors duration-500", revealed || !show3d ? "bg-spark" : "bg-[#00E5FF]")}
          />
          {!show3d ? caption : revealed ? "Photo" : fine ? "3D scan · hover to reveal" : "3D scan · tap to reveal"}
        </span>
        {show3d && caption && <span className="label-mono hidden sm:inline">{caption}</span>}
      </figcaption>
    </figure>
  );
}
