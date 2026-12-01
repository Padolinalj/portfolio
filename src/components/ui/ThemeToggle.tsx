"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        toggle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
      className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-line transition-colors duration-500 ease-premium hover:border-accent"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={isDark}
    >
      <Sun
        aria-hidden="true"
        className="absolute size-[18px] transition-all duration-700 ease-premium"
        style={{ transform: isDark ? "translateY(-150%) rotate(-90deg)" : "none", opacity: isDark ? 0 : 1 }}
      />
      <Moon
        aria-hidden="true"
        className="absolute size-[18px] transition-all duration-700 ease-premium"
        style={{ transform: isDark ? "none" : "translateY(150%) rotate(90deg)", opacity: isDark ? 1 : 0 }}
      />
    </button>
  );
}
