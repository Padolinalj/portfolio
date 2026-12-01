"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { contactCopy } from "@/data/content";
import { cn } from "@/lib/utils";

export function CopyEmail({ email, className }: { email: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // Fallback for older browsers / insecure contexts.
      const ta = document.createElement("textarea");
      ta.value = email;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? contactCopy.copiedLabel : ""}
      </span>
      <button
      type="button"
      onClick={copy}
      className={cn(
        "group inline-flex min-h-11 items-center gap-3 rounded-full border border-line px-5 py-3 font-mono text-sm transition-colors duration-500 ease-premium hover:border-accent hover:bg-accent hover:text-on-accent",
        className,
      )}
      aria-label={`${contactCopy.copyLabel}: ${email}`}
    >
      <span className="relative grid size-4 place-items-center" aria-hidden="true">
        <AnimatePresence mode="popLayout" initial={false}>
          {copied ? (
            <motion.span key="ok" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}>
              <Check className="size-4" />
            </motion.span>
          ) : (
            <motion.span key="copy" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
              <Copy className="size-4" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="relative overflow-hidden">
        <span className={cn("block transition-transform duration-500 ease-premium", copied && "-translate-y-full")}>
          {email}
        </span>
        <span
          className={cn(
            "absolute inset-0 block text-accent-text transition-transform duration-500 ease-premium group-hover:text-on-accent",
            copied ? "translate-y-0" : "translate-y-full",
          )}
          aria-hidden="true"
        >
          {contactCopy.copiedLabel}
        </span>
      </span>
      </button>
    </>
  );
}
