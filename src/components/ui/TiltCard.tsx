"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/utils";

export type TiltHandle = { reset: () => void };

type Props = {
  children: React.ReactNode;
  className?: string;
  max?: number;
};

/**
 * 3D tilt + moving glare on mouse hover. Touch devices and reduced-motion
 * users get a flat card (all content stays visible – nothing is hover-only).
 */
export const TiltCard = forwardRef<TiltHandle, Props>(function TiltCard({ children, className, max = 7 }, ref) {
  const el = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const set = (rx: number, ry: number, gx: number, gy: number, glare: number) => {
    const node = el.current;
    if (!node) return;
    node.style.setProperty("--rx", `${rx}deg`);
    node.style.setProperty("--ry", `${ry}deg`);
    node.style.setProperty("--gx", `${gx}%`);
    node.style.setProperty("--gy", `${gy}%`);
    node.style.setProperty("--glare", String(glare));
  };

  const reset = () => {
    cancelAnimationFrame(frame.current);
    set(0, 0, 50, 50, 0);
  };
  useImperativeHandle(ref, () => ({ reset }));

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => set((0.5 - py) * max * 2, (px - 0.5) * max * 2, px * 100, py * 100, 1));
  };

  return (
    <div className={cn("[perspective:1400px]", className)}>
      <div
        ref={el}
        onPointerMove={onMove}
        onPointerLeave={reset}
        className="tilt relative h-full rounded-[1.75rem] transition-transform duration-700 ease-premium [transform-style:preserve-3d] [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))]"
      >
        {children}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-soft-light transition-opacity duration-500"
          style={{
            opacity: "var(--glare, 0)",
            background: "radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255,255,255,0.65), transparent 55%)",
          }}
        />
      </div>
    </div>
  );
});
