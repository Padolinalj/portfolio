"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { contact, nav, person } from "@/data/content";
import { scrollToHash, useLenis } from "@/components/providers/SmoothScroll";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { EASE } from "@/lib/gsap";
import { cn, isPlaceholder } from "@/lib/utils";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const lenis = useLenis();
  const menuButton = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setScrolled(window.scrollY > 40));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Lock scroll, make the page inert and handle Escape while the mobile menu is open.
  useEffect(() => {
    const targets = ["main", "site-footer"].map((id) => document.getElementById(id));
    if (open) {
      lenis?.stop();
      document.documentElement.style.overflow = "hidden";
      targets.forEach((t) => t?.setAttribute("inert", ""));
      requestAnimationFrame(() => firstLink.current?.focus());
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = "";
      targets.forEach((t) => t?.removeAttribute("inert"));
      window.removeEventListener("keydown", onKey);
    };
  }, [open, lenis]);

  const onNavClick = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    setOpen(false);
    if (pathname !== "/") return; // let Next navigate to "/#section"
    e.preventDefault();
    // Wait a frame so the menu's scroll lock is released first.
    requestAnimationFrame(() => {
      if (scrollToHash(lenis, hash)) history.replaceState(null, "", hash);
    });
  };

  return (
    <>
      <header
        id="site-header"
        className={cn(
          "fixed inset-x-0 top-0 z-[100] transition-[padding,background-color,border-color,backdrop-filter] duration-700 ease-premium",
          scrolled && !open
            ? "border-b border-line bg-bg/75 py-2 backdrop-blur-xl"
            : "border-b border-transparent py-4 md:py-6",
        )}
      >
        <nav aria-label="Primary" className="container-x flex items-center justify-between gap-4">
          <Link
            href="/"
            className="group flex min-h-11 items-center gap-3"
            aria-label={`${person.fullName} — home`}
            onClick={(e) => {
              setOpen(false);
              if (pathname === "/") {
                e.preventDefault();
                if (lenis) lenis.scrollTo(0, { duration: 1.4 });
                else window.scrollTo({ top: 0 });
              }
            }}
          >
            <span className="relative grid size-11 place-items-center overflow-hidden rounded-full bg-fg font-display text-sm font-bold tracking-tight text-bg">
              <span className="transition-transform duration-500 ease-premium group-hover:-translate-y-[150%]">{person.initials}</span>
              <span className="absolute translate-y-[150%] transition-transform duration-500 ease-premium group-hover:translate-y-0">
                ↑
              </span>
            </span>
            <span className="label-mono hidden text-muted sm:block">{person.role}</span>
          </Link>

          <ul className="hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={`/${item.href}`}
                  onClick={(e) => onNavClick(e, item.href)}
                  className="group relative inline-flex min-h-11 items-center overflow-hidden px-3 text-sm font-medium"
                >
                  <span className="relative block overflow-hidden">
                    <span className="block transition-transform duration-500 ease-premium group-hover:-translate-y-full">
                      {item.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 block translate-y-full text-accent-text transition-transform duration-500 ease-premium group-hover:translate-y-0"
                    >
                      {item.label}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <button
              ref={menuButton}
              type="button"
              className="relative grid size-11 place-items-center rounded-full border border-line md:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              <span aria-hidden="true" className="relative block h-3 w-5">
                <span
                  className={cn(
                    "absolute left-0 top-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-premium",
                    open && "translate-y-[5.25px] rotate-45",
                  )}
                />
                <span
                  className={cn(
                    "absolute bottom-0 left-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-premium",
                    open && "-translate-y-[5.25px] -rotate-45",
                  )}
                />
              </span>
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            key="menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="dot-grid fixed inset-0 z-[99] flex flex-col justify-between bg-bg px-[clamp(1rem,4vw,4rem)] pb-8 pt-28 md:hidden"
            initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
            exit={{ clipPath: "inset(0% 0% 100% 0%)" }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            <ul className="flex flex-col gap-1">
              {nav.map((item, i) => (
                <li key={item.href} className="overflow-hidden">
                  <motion.div
                    initial={{ y: "110%" }}
                    animate={{ y: "0%" }}
                    exit={{ y: "110%" }}
                    transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.07 }}
                  >
                    <Link
                      ref={i === 0 ? firstLink : undefined}
                      href={`/${item.href}`}
                      onClick={(e) => onNavClick(e, item.href)}
                      className="flex min-h-14 items-baseline gap-4 py-1 font-display text-[clamp(2.75rem,13vw,4.5rem)] font-semibold leading-none tracking-tight"
                    >
                      <span className="label-mono text-accent-text">0{i + 1}</span>
                      {item.label}
                    </Link>
                  </motion.div>
                </li>
              ))}
            </ul>
            <motion.div
              className="flex flex-col gap-2 border-t border-line pt-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
            >
              <span className="label-mono text-muted">{person.availability}</span>
              {!isPlaceholder(contact.email) ? (
                <a className="min-h-11 py-2 text-lg underline-offset-4 hover:underline" href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
              ) : (
                <span className="py-2 text-lg">{contact.email}</span>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
