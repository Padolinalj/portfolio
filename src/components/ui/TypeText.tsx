"use client";

import { useEffect, useState } from "react";

/** Types `text` out once the intro is done. Space is reserved up-front, so nothing shifts. */
export function TypeText({ text, delay = 900, speed = 55 }: { text: string; delay?: number; speed?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let i = 0;
    // Reduced motion: show the full text right away, no typing.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timer = setTimeout(() => setCount(text.length), 0);
      return () => clearTimeout(timer);
    }
    const step = () => {
      i += 1;
      setCount(i);
      if (i < text.length) timer = setTimeout(step, speed + Math.random() * 40);
    };
    const begin = () => {
      timer = setTimeout(step, delay);
    };
    // Start once the intro is done (html.is-ready). Watching the class instead of
    // listening for a one-off event means a missed event can never leave it blank.
    const root = document.documentElement;
    let observer: MutationObserver | undefined;
    if (root.classList.contains("is-ready")) begin();
    else {
      observer = new MutationObserver(() => {
        if (!root.classList.contains("is-ready")) return;
        observer?.disconnect();
        begin();
      });
      observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    }
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [text, delay, speed]);

  return (
    <span className="relative inline-block">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible">
        {text}
      </span>
      <span aria-hidden="true" className="absolute inset-0 whitespace-nowrap">
        {text.slice(0, count)}
        <span className="caret" />
      </span>
    </span>
  );
}
