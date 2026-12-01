import { gsap } from "@/lib/gsap";
import { CustomEase } from "gsap/CustomEase";
import { Agent } from "./agent";
import { HUD } from "./hud";
import { SelectionBox } from "./selectionBox";
import { Typer, canType, disposeTyping, initTyping } from "./typer";
import { LIVEBUILD_REPLAY, LIVEBUILD_SELECT, type LiveBuildSelectDetail } from "./events";
import { bottomRight, clamp, quad, rand, topLeft, type Point } from "./tween";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  HERO INTRO · the single owner of the first view's entrance.
 *  One GSAP master timeline drives the agents, selection boxes, typing, reveals,
 *  stat count-up and HUD. Nothing else animates these elements.
 *
 *  Gates: <html class="build-pending"> is set before first paint (layout boot
 *  script) and hides every [data-build] element in the hero. The timeline starts
 *  after the intro screen (html.is-ready) + document.fonts.ready + the photo's
 *  decode() (max HERO_INTRO.readyTimeoutMs). If this module never arms within
 *  HERO_INTRO.failsafeMs, the boot script drops the class so the hero shows.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const HERO_INTRO = {
  /** Cue points in seconds (desktop). Mobile multiplies every time by `mobileScale`. */
  t: {
    bg: 0,
    agentsIn: 0.2,
    wordBox: 0.6,
    letters: 0.9,
    photoBox: 1.2,
    photo: 1.5,
    name: 1.8,
    rest: 2.4,
    click: 2.62,
    stats: 2.7,
    idle: 3.2,
  },
  dur: {
    bg: 0.6,
    flyIn: 0.42,
    box: 0.3,
    letter: 0.55,
    letterStagger: 0.04,
    photo: 0.9,
    type: 0.5,
    rest: 0.6,
    restStagger: 0.08,
    stats: 0.8,
    decoStagger: 0.06,
    idle: 0.5,
    idleHold: 0.6,
    exit: 0.6,
  },
  mobileScale: 0.62,
  agents: { desktop: ["UI", "Lj", "API", "QA"], mobile: ["UI", "Lj"] },
  layersPerStep: 12,
  failsafeMs: 2500,
  readyTimeoutMs: 1500,
  ease: { enter: "0.22,1,0.36,1", exit: "0.64,0,0.78,0" },
} as const;

const COLORS: Record<string, string> = { Lj: "#2f5bff", UI: "#ff7a1a", API: "#16a34a", QA: "#e0457b" };
const PROPS = "opacity,transform,transformOrigin,clipPath,visibility";

let easesReady = false;
/** Registers the shared "lb-enter" / "lb-exit" eases (used by every live-build timeline). */
export function ensureEases() {
  if (easesReady) return;
  gsap.registerPlugin(CustomEase);
  CustomEase.create("lb-enter", HERO_INTRO.ease.enter);
  CustomEase.create("lb-exit", HERO_INTRO.ease.exit);
  easesReady = true;
}

/** Quadratic-bezier point with a sideways bend and a tiny overshoot near the end. */
export function curve(a: Point, b: Point, bend: number, e: number, overshoot: number, t: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = quad(a, { x: a.x + dx / 2 - dy * bend, y: a.y + dy / 2 + dx * bend }, b, e);
  const len = Math.hypot(dx, dy) || 1;
  const k = overshoot * Math.sin(Math.PI * clamp((t - 0.72) / 0.28, 0, 1));
  return { x: p.x + (dx / len) * k, y: p.y + (dy / len) * k };
}

const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${s}`;
};

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

export type HeroIntroHandle = { replay: () => void; destroy: () => void };

export function createHeroIntro(root: HTMLElement): HeroIntroHandle {
  const html = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    html.classList.remove("build-pending", "build-running");
    return { replay: () => {}, destroy: () => {} };
  }
  ensureEases();
  let intro = new HeroIntro(root);
  intro.start(false);
  return {
    replay: () => {
      intro.destroy();
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      html.classList.remove("build-done");
      html.classList.add("build-pending");
      intro = new HeroIntro(root);
      intro.start(true);
    },
    destroy: () => intro.destroy(),
  };
}

class HeroIntro {
  private readonly mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  private readonly S = this.mobile ? HERO_INTRO.mobileScale : 1;
  private tl: gsap.core.Timeline | null = null;
  private layer: HTMLDivElement | null = null;
  private hud: HUD | null = null;
  private readonly agents = new Map<string, Agent>();
  private readonly boxes = new Set<SelectionBox>();
  private caret: HTMLSpanElement | null = null;
  private typer: Typer | null = null;
  private typingInit = false;
  private animated: Element[] = [];
  private stats: { el: HTMLElement; text: string }[] = [];
  private offs: (() => void)[] = [];
  private state: "idle" | "waiting" | "running" | "done" | "dead" = "idle";

  constructor(private readonly root: HTMLElement) {}

  private q<T extends Element = HTMLElement>(name: string) {
    return [...this.root.querySelectorAll<T & Element>(`[data-build="${name}"]`)] as T[];
  }

  async start(replay: boolean) {
    const html = document.documentElement;
    // The failsafe already showed the hero (slow JS), or it was built before (client navigation).
    if (!html.classList.contains("build-pending")) return this.markDone();
    html.classList.add("build-armed");
    this.state = "waiting";

    // The hero is "on stage" from first paint (or from the end of the intro screen on a first visit).
    const firstPaint = performance.getEntriesByType("paint").find((e) => e.name === "first-paint")?.startTime;
    let onStageAt = firstPaint ?? performance.now();
    if (!html.classList.contains("is-ready")) {
      await this.waitForReady();
      onStageAt = performance.now();
    }
    if (this.state !== "waiting") return;
    // Ready gate: fonts + photo decode, but never let the hero sit empty past the failsafe budget.
    const budget = Math.max(0, onStageAt + HERO_INTRO.failsafeMs - 200 - performance.now());
    const img = this.root.querySelector<HTMLImageElement>(".poster-photo");
    await Promise.race([
      Promise.all([document.fonts?.ready, img?.decode?.().catch(() => {})]),
      wait(Math.min(HERO_INTRO.readyTimeoutMs, budget)),
    ]);
    if (this.state !== "waiting") return;
    // Reloaded half-way down the page: don't animate something nobody sees.
    if (!replay && window.scrollY > 40) return this.markDone();
    try {
      this.play();
    } catch (err) {
      if (process.env.NODE_ENV !== "production") console.warn("[heroIntro] skipped:", err);
      this.finish("silent");
    }
  }

  private waitForReady() {
    const html = document.documentElement;
    return new Promise<void>((resolve) => {
      const mo = new MutationObserver(() => {
        if (!html.classList.contains("is-ready")) return;
        cleanup();
        resolve();
      });
      const t = window.setTimeout(() => {
        cleanup();
        resolve(); // never wait forever on the intro screen
      }, 9000);
      const cleanup = () => {
        mo.disconnect();
        window.clearTimeout(t);
      };
      mo.observe(html, { attributes: true, attributeFilter: ["class"] });
      this.offs.push(cleanup);
    });
  }

  // ───────────────────────────── the timeline ─────────────────────────────
  private play() {
    const html = document.documentElement;
    const S = this.S;
    const T = HERO_INTRO.t;
    const D = HERO_INTRO.dur;
    const at = (s: number) => s * S;
    const d = (s: number) => s * S;

    const glow = this.q("glow");
    const photoGlow = this.q("photo-glow");
    const [word] = this.q("word");
    const letters = word ? [...word.querySelectorAll<HTMLElement>("[data-letter]")] : [];
    const [photo] = this.q("photo");
    // the wipe runs on the <img>: clip-path on the element that carries the drop-shadow paints a box in Chromium
    const photoImg = photo?.querySelector("img") ?? photo;
    const [name] = this.q("name");
    const dot = this.q("dot");
    const lead = [...this.q("tag"), ...this.q("hello")];
    const rest = this.q("rest");
    const [cta] = this.q<HTMLAnchorElement>("cta");
    const statItems = this.q("stat");
    const decos = this.q("deco");
    if (!word || !photo || !name) return this.finish("silent");

    this.stats = statItems.flatMap((li) => {
      const v = li.querySelector<HTMLElement>("[data-stat-value]");
      return v ? [{ el: v, text: v.textContent ?? "" }] : [];
    });
    this.animated = [...glow, ...photoGlow, word, ...letters, photo, photoImg, name, ...dot, ...lead, ...rest, ...(cta ? [cta] : []), ...statItems, ...decos];

    // typing (CSS Custom Highlight) or a clip wipe fallback
    if (canType()) {
      initTyping();
      this.typingInit = true;
      this.typer = new Typer(name, (n) => !!n.parentElement?.closest('[data-build="dot"]'));
      this.typer.hideAll();
    }

    // overlay + agents + HUD
    const layer = document.createElement("div");
    layer.className = "lb-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    this.layer = layer;
    const roster = this.mobile ? HERO_INTRO.agents.mobile : HERO_INTRO.agents.desktop;
    roster.forEach((n) => this.agents.set(n, new Agent(layer, n, COLORS[n], this.mobile)));
    const role = this.mobile
      ? { word: "UI", photo: "Lj", name: "UI", click: "Lj" }
      : { word: "UI", photo: "Lj", name: "API", click: "QA" };
    const A = (n: string) => this.agents.get(n)!;

    const steps = letters.length + (this.typer?.total ?? 1) + rest.length + statItems.length + decos.length + 2;
    const totalLayers = steps * HERO_INTRO.layersPerStep;
    this.hud = new HUD(this.mobile, () => this.skip("button"), {
      stages: ["Layout", "Styling", "Done"],
      onReplay: () => window.dispatchEvent(new Event(LIVEBUILD_REPLAY)),
    });
    this.hud.setTotals(totalLayers, roster.length);

    // starting states (inline), then lift the CSS gate in the same frame → no flash
    gsap.set([...glow, ...photoGlow], { opacity: 0 });
    gsap.set(word, { opacity: 1 });
    gsap.set(letters, { yPercent: 118 });
    gsap.set(photo, { opacity: 1 });
    gsap.set(photoImg, { clipPath: "inset(100% 0% 0% 0%)", scale: 1.04, transformOrigin: "50% 100%" });
    gsap.set(name, { opacity: 0 });
    gsap.set(dot, { opacity: 0, scale: 0, transformOrigin: "50% 80%" });
    gsap.set([...lead, ...rest, ...statItems], { opacity: 0, y: 14 });
    gsap.set(decos, { opacity: 0, scale: 0.6 });
    if (!this.typer) gsap.set(name, { clipPath: "inset(0% 100% 0% 0%)" });
    html.classList.remove("build-pending");
    html.classList.add("build-running");
    this.state = "running";

    // agents start just off their own screen edge
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const edge: Record<string, Point> = {
      UI: { x: vw * 0.45, y: -40 },
      Lj: { x: -40, y: vh * 0.62 },
      API: { x: vw + 40, y: vh * 0.5 },
      QA: { x: vw * 0.3, y: vh + 40 },
    };
    this.agents.forEach((a, n) => {
      a.place(edge[n]);
      a.render();
    });

    const tl = gsap.timeline({ paused: true, defaults: { ease: "lb-enter" }, onComplete: () => this.finish("done") });
    this.tl = tl;
    tl.eventCallback("onUpdate", () => this.hud?.setDone(Math.round(tl.progress() * totalLayers)));

    // 0.0 · background glow
    tl.to(glow, { opacity: 0.6, duration: d(D.bg) }, at(T.bg));

    // 0.2 · agents fly in on curved paths
    const r = (el: Element) => el.getBoundingClientRect();
    this.fly(tl, A(role.word), () => topLeft(word), at(T.agentsIn), at(T.wordBox) - at(T.agentsIn));
    this.fly(tl, A(role.photo), () => ({ x: Math.max(24, r(photo).left + r(photo).width * 0.12), y: r(photo).top + r(photo).height * 0.35 }), at(T.agentsIn) + 0.04, d(D.flyIn));
    if (!this.mobile) {
      this.fly(tl, A(role.name), () => ({ x: r(name).left + 30, y: r(name).top - 50 }), at(T.agentsIn) + 0.08, d(D.flyIn));
      this.fly(tl, A(role.click), () => ({ x: (cta ? r(cta).right : vw * 0.3) + 60, y: (cta ? r(cta).top : vh * 0.8) - 30 }), at(T.agentsIn) + 0.12, d(D.flyIn));
    }

    // 0.6 · selection over the giant word → 0.9 letters rise in
    const wordBox = this.select(tl, A(role.word), word, "PORTFOLIO", at(T.wordBox), d(D.box));
    tl.to(letters, { yPercent: 0, duration: d(D.letter), stagger: d(D.letterStagger) }, at(T.letters));
    tl.call(() => wordBox()?.fadeOut(() => {}), [], at(T.letters) + 0.1);

    // 1.2 · selection around the photo → 1.5 bottom-to-top wipe, glow intensifies
    this.fly(tl, A(role.photo), () => topLeft(photo), at(T.photoBox) - d(0.32), d(0.32));
    const photoBox = this.select(tl, A(role.photo), photo, "Photo", at(T.photoBox), d(D.box));
    tl.to(photoImg, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: d(D.photo) }, at(T.photo));
    tl.to(photoGlow, { opacity: 1, duration: d(D.photo) }, at(T.photo));
    tl.to(glow, { opacity: 1, duration: d(D.photo) }, at(T.photo));
    tl.call(() => photoBox()?.fadeOut(() => {}), [], at(T.photo) + 0.15);

    // 1.8 · the name is typed with an I-beam caret, then the accent dot pops in
    tl.to(lead, { opacity: 1, y: 0, duration: d(0.5), stagger: d(0.06) }, at(T.name) - d(0.12));
    const caretAt = (): Point => {
      const c = this.typer?.caretBox;
      return c ? { x: c.x + 4, y: c.y + c.h * 0.72 } : { x: r(name).left, y: r(name).top + 20 };
    };
    tl.call(() => this.typer?.measureCaret(), [], at(T.name) - d(0.3));
    this.fly(tl, A(role.name), caretAt, at(T.name) - d(0.3), d(0.3), false);
    tl.set(name, { opacity: 1 }, at(T.name));
    tl.call(() => this.showCaret(A(role.name).color), [], at(T.name));
    if (this.typer) {
      const typer = this.typer;
      const k = { v: 0 };
      tl.to(
        k,
        {
          v: typer.total,
          duration: d(D.type),
          ease: "none",
          onUpdate: () => {
            typer.setTyped(Math.round(k.v));
            typer.measureCaret();
            this.moveCaret();
            const agent = A(role.name);
            agent.place(caretAt());
            agent.render();
          },
        },
        at(T.name),
      );
    } else {
      tl.to(name, { clipPath: "inset(0% 0% 0% 0%)", duration: d(D.type), ease: "none" }, at(T.name));
    }
    tl.call(() => this.hideCaret(), [], at(T.name) + d(D.type) + 0.02);
    tl.to(dot, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(3)" }, at(T.name) + d(D.type) + 0.04);

    // 2.4 · role, intro, CTA fade up; an agent "clicks" the CTA
    tl.to(rest, { opacity: 1, y: 0, duration: d(D.rest), stagger: d(D.restStagger) }, at(T.rest));
    if (cta) {
      const ctaCenter = () => ({ x: r(cta).left + r(cta).width * 0.62, y: r(cta).top + r(cta).height * 0.55 });
      this.fly(tl, A(role.click), ctaCenter, at(T.click) - d(0.3), d(0.3));
      tl.to(cta, { scale: 0.94, duration: 0.09, ease: "lb-exit", transformOrigin: "50% 50%" }, at(T.click));
      tl.to(cta, { scale: 1, duration: 0.25, ease: "lb-enter" }, at(T.click) + 0.09);
    }

    // 2.7 · stats count up, decorations pop, HUD slides up
    tl.to(statItems, { opacity: 1, y: 0, duration: d(0.5), stagger: d(0.08) }, at(T.stats));
    this.stats.forEach(({ el, text }) => {
      const m = /^(\d+)(.*)$/.exec(text);
      if (!m) return;
      const n = Number(m[1]);
      const ord = /^(st|nd|rd|th)\b/.test(m[2]);
      const tail = ord ? m[2].replace(/^(st|nd|rd|th)/, "") : m[2];
      const c = { v: ord ? 1 : 0 };
      tl.to(
        c,
        {
          v: n,
          duration: d(D.stats),
          ease: "power2.out",
          onUpdate: () => {
            const v = Math.round(c.v);
            el.textContent = `${ord ? ordinal(v) : v}${tail}`;
          },
        },
        at(T.stats),
      );
    });
    tl.to(decos, { opacity: 1, scale: 1, duration: 0.55, stagger: d(D.decoStagger), ease: "back.out(2.2)" }, at(T.stats) + 0.05);
    tl.call(() => this.hud?.show(), [], at(T.stats));

    // 3.2 · agents drift to idle spots in the empty right zone, then exit; HUD completes
    const spots = [
      { x: 0.87, y: 0.24 },
      { x: 0.93, y: 0.33 },
      { x: 0.85, y: 0.74 },
      { x: 0.91, y: 0.82 },
    ];
    [...this.agents.values()].forEach((a, i) => {
      const s = spots[i % spots.length];
      this.fly(tl, a, () => ({ x: vw * s.x, y: vh * s.y }), at(T.idle) + i * 0.05, d(D.idle));
      this.fly(tl, a, () => ({ x: vw + 60, y: vh * s.y + rand(-40, 40) }), at(T.idle) + d(D.idle) + d(D.idleHold) + i * 0.06, D.exit, { ease: "lb-exit", overshoot: false });
    });
    tl.call(() => this.hud?.finish(), [], at(T.idle));

    // keep boxes glued if the window is resized mid-intro
    const onResize = () => this.boxes.forEach((b) => (b.measure(), b.render()));
    window.addEventListener("resize", onResize);
    this.offs.push(() => window.removeEventListener("resize", onResize));
    // any scroll or key press jumps to the end
    const onUser = () => this.skip("user");
    const opts = { passive: true } as const;
    window.addEventListener("wheel", onUser, opts);
    window.addEventListener("touchmove", onUser, opts);
    window.addEventListener("keydown", onUser);
    this.offs.push(() => {
      window.removeEventListener("wheel", onUser);
      window.removeEventListener("touchmove", onUser);
      window.removeEventListener("keydown", onUser);
    });
    const tick = () => this.hud?.update();
    gsap.ticker.add(tick);
    this.offs.push(() => gsap.ticker.remove(tick));

    tl.play(0);
  }

  /** Curved, eased flight of an agent toward a (live) target point. */
  private fly(
    tl: gsap.core.Timeline,
    agent: Agent,
    to: () => Point,
    at: number,
    dur: number,
    opts: boolean | { ease?: string; overshoot?: boolean } = {},
  ) {
    const o = typeof opts === "boolean" ? { overshoot: opts } : opts;
    const ease = gsap.parseEase(o.ease ?? "lb-enter");
    const bend = rand(-0.24, 0.24) || 0.12; // never a perfect straight line
    const overshoot = o.overshoot === false ? 0 : rand(3, 7);
    const s = { t: 0 };
    let from: Point = agent.position;
    tl.to(
      s,
      {
        t: 1,
        duration: Math.max(0.05, dur),
        ease: "none",
        immediateRender: false,
        onStart: () => {
          from = agent.position;
          agent.show();
        },
        onUpdate: () => {
          agent.place(curve(from, to(), bend, ease(s.t), overshoot, s.t));
          agent.render();
        },
      },
      at,
    );
  }

  /** Agent drags a selection box from the top-left to the bottom-right corner. */
  private select(tl: gsap.core.Timeline, agent: Agent, el: HTMLElement, label: string, at: number, dur: number) {
    let box: SelectionBox | null = null;
    tl.call(
      () => {
        if (!this.layer) return;
        box = new SelectionBox(this.layer, el, agent.color, label);
        this.boxes.add(box);
        box.measure();
        box.render();
        box.draw(dur * 1000);
        window.dispatchEvent(
          new CustomEvent<LiveBuildSelectDetail>(LIVEBUILD_SELECT, { detail: { el, color: agent.color, ms: dur * 1000 } }),
        );
      },
      [],
      at,
    );
    this.fly(tl, agent, () => bottomRight(el), at, dur, false);
    return () => box;
  }

  private showCaret(color: string) {
    if (!this.layer || !this.typer) return;
    const c = document.createElement("span");
    c.className = "lb-caret";
    c.style.setProperty("--c", color);
    this.layer.append(c);
    this.caret = c;
    this.moveCaret();
  }

  private moveCaret() {
    const box = this.typer?.caretBox;
    if (!this.caret || !box) return;
    this.caret.style.height = `${box.h}px`;
    this.caret.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
  }

  private hideCaret() {
    this.caret?.remove();
    this.caret = null;
  }

  /** Skip button, scroll or key press: jump to the end instantly. */
  private skip(reason: "button" | "user") {
    if (this.state !== "running") return;
    this.tl?.progress(1, true);
    this.finish(reason === "user" ? "user" : "done");
  }

  /** Leave the hero exactly as its CSS describes it, with no inline animation state. */
  private finish(how: "done" | "user" | "silent") {
    if (this.state === "done" || this.state === "dead") return;
    this.state = "done";
    this.tl?.kill();
    this.tl = null;
    this.typer?.finish();
    if (this.typingInit) disposeTyping();
    this.typingInit = false;
    this.hideCaret();
    this.boxes.forEach((b) => b.destroy());
    this.boxes.clear();
    this.agents.forEach((a) => a.destroy());
    this.agents.clear();
    this.layer?.remove();
    this.layer = null;
    if (this.animated.length) gsap.set(this.animated, { clearProps: PROPS });
    this.stats.forEach(({ el, text }) => (el.textContent = text));
    if (how === "done") this.hud?.finish();
    else this.hud?.hideNow();
    this.offs.forEach((f) => f());
    this.offs = [];
    this.markDone();
  }

  private markDone() {
    const html = document.documentElement;
    html.classList.remove("build-pending", "build-running", "build-armed");
    html.classList.add("build-done");
    if (this.state !== "dead") this.state = "done";
  }

  /** Unmount / replay: stop and show everything, keep nothing on screen. */
  destroy() {
    if (this.state === "waiting" || this.state === "idle") {
      // not started yet (e.g. React dev double-mount): keep the gate for the next mount
      this.offs.forEach((f) => f());
      this.offs = [];
      this.state = "dead";
      return;
    }
    this.finish("silent");
    this.hud?.destroy();
    this.hud = null;
    this.state = "dead";
  }
}
