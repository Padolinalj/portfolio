import { gsap, ScrollTrigger } from "@/lib/gsap";
import { Agent } from "./agent";
import { Typer, canType, disposeTyping, initTyping } from "./typer";
import { curve, ensureEases } from "./heroIntro";
import { rand, type Point } from "./tween";

/**
 * Types a terminal card in, line by line, with the live-build agent "Lj" and an I-beam caret.
 * Same pieces as the hero intro (Agent, Typer, GSAP timeline, lb-enter/lb-exit eases).
 *
 * Markup: a root element with [data-term-line] children; elements marked [data-term-after]
 * (e.g. the status dot) appear once their line is typed. Typing speed: CSS var --type-ms
 * on the root (ms per character).
 */
export function createTerminalBuild(root: HTMLElement): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !canType()) return () => {};
  ensureEases();
  initTyping();

  const lines = [...root.querySelectorAll<HTMLElement>("[data-term-line]")];
  const typers = lines.map((l) => new Typer(l));
  const afters = [...root.querySelectorAll<HTMLElement>("[data-term-after]")];
  const endCaret = root.querySelector<HTMLElement>("[data-term-caret]");
  typers.forEach((t) => t.hideAll());
  gsap.set(afters, { opacity: 0, scale: 0.4 });
  if (endCaret) gsap.set(endCaret, { opacity: 0 });

  const msPerChar = parseFloat(getComputedStyle(root).getPropertyValue("--type-ms")) || 14;
  let tl: gsap.core.Timeline | null = null;
  let layer: HTMLDivElement | null = null;
  let agent: Agent | null = null;
  let caret: HTMLSpanElement | null = null;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    tl?.kill();
    typers.forEach((t) => t.finish());
    gsap.set(afters, { clearProps: "opacity,transform" });
    if (endCaret) gsap.set(endCaret, { clearProps: "opacity" });
    agent?.destroy();
    caret?.remove();
    layer?.remove();
    disposeTyping();
    window.removeEventListener("wheel", onFastScroll);
  };

  // Scrolled far past while it was typing → just complete it.
  const onFastScroll = () => {
    if (root.getBoundingClientRect().bottom < 0) finish();
  };

  const play = () => {
    if (finished) return;
    // Jumped straight past it (e.g. a nav link): no animation nobody sees.
    if (root.getBoundingClientRect().bottom < 0) return finish();

    layer = document.createElement("div");
    layer.className = "lb-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    agent = new Agent(layer, "Lj", "#2f5bff", window.matchMedia("(pointer: coarse)").matches);
    caret = document.createElement("span");
    caret.className = "lb-caret";
    caret.style.setProperty("--c", "#2f5bff");
    caret.style.opacity = "0";
    layer.append(caret);
    const a = agent;
    const c = caret;

    const r0 = root.getBoundingClientRect();
    a.place({ x: window.innerWidth + 40, y: r0.top + r0.height * 0.4 });
    a.render();
    a.show();

    tl = gsap.timeline({ defaults: { ease: "lb-enter" }, onComplete: finish });
    let at = 0;

    const caretPoint = (t: Typer): Point => {
      t.measureCaret();
      const b = t.caretBox;
      return b ? { x: b.x + 4, y: b.y + b.h * 0.8 } : { x: root.getBoundingClientRect().left, y: root.getBoundingClientRect().top };
    };
    const moveCaret = (t: Typer) => {
      const b = t.caretBox;
      if (!b) return;
      c.style.height = `${b.h}px`;
      c.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0)`;
    };

    // fly in on a curved path to the first line
    const fly = (to: () => Point, start: number, dur: number) => {
      const s = { t: 0 };
      const bend = rand(-0.22, 0.22) || 0.1;
      const ease = gsap.parseEase("lb-enter");
      let from = a.position;
      tl!.to(s, {
        t: 1,
        duration: dur,
        ease: "none",
        onStart: () => {
          from = a.position;
        },
        onUpdate: () => {
          a.place(curve(from, to(), bend, ease(s.t), rand(2, 4), s.t));
          a.render();
        },
      }, start);
    };
    fly(() => caretPoint(typers[0]), 0, 0.55);
    at = 0.55;
    tl.set(c, { opacity: 1 }, at);

    typers.forEach((t, i) => {
      const k = { v: 0 };
      const dur = Math.max(0.12, (t.total * msPerChar) / 1000);
      if (i > 0) at += 0.08; // tiny pause at each new line
      tl!.to(
        k,
        {
          v: t.total,
          duration: dur,
          ease: "none",
          onUpdate: () => {
            t.setTyped(Math.round(k.v));
            const p = caretPoint(t);
            moveCaret(t);
            a.place(p);
            a.render();
          },
        },
        at,
      );
      at += dur;
      const after = afters.filter((el) => lines[i].contains(el));
      if (after.length) tl!.to(after, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2.5)" }, at);
    });

    // hand over to the resting block caret, then the agent leaves
    tl.set(c, { opacity: 0 }, at + 0.05);
    if (endCaret) tl.to(endCaret, { opacity: 1, duration: 0.15 }, at + 0.05);
    const s = { t: 0 };
    let from: Point = { x: 0, y: 0 };
    const exitTo = () => ({ x: window.innerWidth + 60, y: from.y - 40 });
    const ease = gsap.parseEase("lb-exit");
    tl.to(s, {
      t: 1,
      duration: 0.6,
      ease: "none",
      onStart: () => {
        from = a.position;
      },
      onUpdate: () => {
        a.place(curve(from, exitTo(), 0.15, ease(s.t), 0, s.t));
        a.render();
      },
    }, at + 0.3);

    window.addEventListener("wheel", onFastScroll, { passive: true });
  };

  const st = ScrollTrigger.create({ trigger: root, start: "top 78%", once: true, onEnter: play });
  return () => {
    st.kill();
    finish();
  };
}
