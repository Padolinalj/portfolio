import { Agent } from "./agent";
import { LIVEBUILD_SELECT, type LiveBuildSelectDetail } from "./events";
import { HUD } from "./hud";
import { SelectionBox } from "./selectionBox";
import { Typer, canType, disposeTyping, initTyping } from "./typer";
import { bottomRight, isOnScreen, rand, topLeft, type Point } from "./tween";

export type AgentKind = "box" | "type" | "logo";

const ROSTER = [
  { name: "Lj", color: "#2f5bff" }, // site accent
  { name: "UI", color: "#ff7a1a" }, // site spark
  { name: "API", color: "#16a34a" },
  { name: "QA", color: "#e0457b" },
  { name: "Motion", color: "#8b5cf6" },
  { name: "Data", color: "#0ea5b7" },
];
const LAYERS_PER_TARGET = 7;
const MAX_PARALLEL = 3; // per section, so it reads clearly but keeps pace
const START_DELAY = 1100; // let the hero's own entrance play first

type Section = {
  el: Element;
  targets: Target[];
  state: "idle" | "active" | "done";
  queue: Target[];
  running: number;
};

type Target = {
  el: HTMLElement;
  kind: AgentKind;
  label: string;
  section: Section;
  state: "pending" | "waiting" | "queued" | "running" | "done";
  typer?: Typer;
};

type Caret = { typer: Typer; el: HTMLElement };

/**
 * Plays the "live build": collaborative cursors select real elements, type their
 * text and reveal them, section by section (once each), with a progress HUD.
 */
export class Director {
  private readonly touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  private readonly layer: HTMLDivElement;
  private readonly hud: HUD;
  private readonly agents: Agent[] = [];
  private readonly sections: Section[] = [];
  private readonly targets: Target[] = [];
  private readonly byEl = new Map<Element, Target>();
  private readonly boxes = new Set<SelectionBox>();
  private readonly carets = new Set<Caret>();
  private readonly timers = new Set<number>();
  private readonly wakers = new Set<() => void>();

  private sectionIO: IntersectionObserver | null = null;
  private targetIO: IntersectionObserver | null = null;
  private readyMO: MutationObserver | null = null;
  private raf = 0;
  private rr = 0;
  private done = 0;
  private halted = false;
  private idleTimer = 0;

  private constructor() {
    this.layer = document.createElement("div");
    this.layer.className = "lb-layer";
    this.layer.setAttribute("aria-hidden", "true");
    document.body.append(this.layer);
    this.hud = new HUD(this.touch, () => this.skip());
  }

  /** Returns null when there is nothing to animate. */
  static create(): Director | null {
    const sectionEls = [...document.querySelectorAll("[data-agent-section]")];
    if (!sectionEls.some((s) => s.querySelector("[data-agent]"))) return null;
    const d = new Director();
    d.collect(sectionEls);
    return d;
  }

  private collect(sectionEls: Element[]) {
    initTyping();
    const typing = canType();
    for (const el of sectionEls) {
      const section: Section = { el, targets: [], state: "idle", queue: [], running: 0 };
      el.querySelectorAll<HTMLElement>("[data-agent]").forEach((t) => {
        if (this.byEl.has(t)) return; // nested sections: first one wins
        let kind = (t.dataset.agent as AgentKind) || "box";
        if (!["box", "type", "logo"].includes(kind)) kind = "box";
        const target: Target = { el: t, kind, label: t.dataset.agentLabel ?? "", section, state: "pending" };
        if (kind === "type" && typing) {
          const typer = new Typer(t);
          if (typer.total) {
            target.typer = typer;
            typer.hideAll(); // text stays in the DOM, painted transparent
          } else target.kind = "box";
        } else if (kind === "type") target.kind = "box"; // no Highlight API → just select it
        if (!target.typer) t.classList.add("lb-pending");
        section.targets.push(target);
        this.targets.push(target);
        this.byEl.set(t, target);
      });
      if (section.targets.length) this.sections.push(section);
    }
    document.documentElement.classList.add("lb-on");
    this.hud.setTotals(this.targets.length * LAYERS_PER_TARGET, this.touch ? 3 : 6);
  }

  /** Wait for the intro (html.is-ready), then start watching sections. */
  start() {
    const root = document.documentElement;
    const go = () => this.later(() => this.observe(), START_DELAY);
    if (root.classList.contains("is-ready")) go();
    else {
      this.readyMO = new MutationObserver(() => {
        if (!root.classList.contains("is-ready")) return;
        this.readyMO?.disconnect();
        go();
      });
      this.readyMO.observe(root, { attributes: true, attributeFilter: ["class"] });
    }
  }

  private observe() {
    if (this.halted) return;
    const bySection = new Map(this.sections.map((s) => [s.el, s]));
    this.sectionIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const s = bySection.get(e.target);
          if (!s || s.state === "done") continue;
          const enough = e.isIntersecting && (e.intersectionRatio >= 0.25 || e.intersectionRect.height >= window.innerHeight * 0.25);
          if (enough && s.state === "idle") this.activate(s);
          // scrolled past quickly → finish it instantly
          else if (!e.isIntersecting && s.state === "active" && e.boundingClientRect.bottom < 0) this.completeSection(s);
        }
      },
      { threshold: [0, 0.1, 0.25, 0.5] },
    );
    this.targetIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const t = this.byEl.get(e.target);
          if (!t || t.state !== "waiting" || !isOnScreen(t.el)) continue;
          this.targetIO?.unobserve(t.el);
          this.enqueue(t);
          this.pump(t.section);
        }
      },
      { threshold: [0.2, 0.35, 0.5, 0.75] },
    );
    this.sections.forEach((s) => this.sectionIO?.observe(s.el));
  }

  private activate(s: Section) {
    s.state = "active";
    for (const t of s.targets) {
      if (t.state !== "pending") continue;
      if (isOnScreen(t.el)) this.enqueue(t);
      else if (t.kind === "logo") this.complete(t); // off-screen logos just appear
      else {
        t.state = "waiting"; // e.g. project cards further along the horizontal track
        this.targetIO?.observe(t.el);
      }
    }
    this.checkSection(s);
    this.pump(s);
  }

  private enqueue(t: Target) {
    t.state = "queued";
    t.section.queue.push(t);
    t.section.queue.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }

  /** A target waits until any target it sits inside (e.g. its card) is done. */
  private ready(t: Target) {
    for (let p = t.el.parentElement; p && p !== t.section.el; p = p.parentElement) {
      const owner = this.byEl.get(p);
      if (owner && owner.state !== "done") return false;
    }
    return true;
  }

  private freeAgent(): Agent | null {
    const max = this.touch ? 3 : 6;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[(this.rr + i) % this.agents.length];
      if (!a.busy) {
        this.rr = (this.agents.indexOf(a) + 1) % Math.max(1, this.agents.length);
        return a;
      }
    }
    if (this.agents.length >= max) return null;
    const r = ROSTER[this.agents.length];
    const a = new Agent(this.layer, r.name, r.color, this.touch);
    this.agents.push(a);
    return a;
  }

  private pump(s: Section) {
    while (!this.halted && s.state === "active" && s.running < MAX_PARALLEL) {
      const i = s.queue.findIndex((t) => this.ready(t));
      if (i < 0) return;
      const agent = this.freeAgent();
      if (!agent) return;
      const [t] = s.queue.splice(i, 1);
      s.running++;
      window.clearTimeout(this.idleTimer);
      this.hud.show();
      this.run(t, agent).finally(() => {
        s.running--;
        this.checkSection(s);
        this.sections.forEach((x) => this.pump(x));
        this.maybeIdle();
      });
    }
  }

  private async run(t: Target, agent: Agent) {
    t.state = "running";
    agent.busy = true;
    this.syncDots();
    const quick = t.kind === "logo";
    const box = new SelectionBox(this.layer, t.el, agent.color, t.label);
    try {
      if (!agent.visible) this.enter(agent, t.el);
      // 1 · fly to the start corner
      await agent.moveTo(() => topLeft(t.el), quick ? { dur: this.touch ? 280 : rand(380, 520) } : {});
      if (this.halted) return;
      // 2 · drag the selection open to the opposite corner
      this.boxes.add(box);
      box.measure();
      box.render();
      const drawMs = quick ? 220 : 400;
      box.draw(drawMs);
      window.dispatchEvent(
        new CustomEvent<LiveBuildSelectDetail>(LIVEBUILD_SELECT, { detail: { el: t.el, color: agent.color, ms: drawMs } }),
      );
      await agent.moveTo(() => bottomRight(t.el), { dur: drawMs, overshoot: false });
      if (this.halted) return;
      agent.stick(() => bottomRight(t.el));

      if (t.typer) {
        // 3 · type the real text in
        const caret: Caret = { typer: t.typer, el: document.createElement("span") };
        caret.el.className = "lb-caret";
        caret.el.style.setProperty("--c", agent.color);
        this.layer.append(caret.el);
        this.carets.add(caret);
        t.typer.measureCaret();
        const at = (): Point => {
          const c = t.typer?.caretBox;
          return c ? { x: c.x + 4, y: c.y + c.h * 0.7 } : bottomRight(t.el);
        };
        await agent.moveTo(at, { dur: 260, overshoot: false });
        if (this.halted) return;
        agent.stick(at);
        await t.typer.type((ms) => this.sleep(ms), () => this.halted);
        caret.el.remove();
        this.carets.delete(caret);
        if (this.halted) return;
        await this.sleep(160);
      } else {
        await this.sleep(quick ? 120 : 300); // hold
      }
      if (this.halted) return;
      // 4 · reveal + fade the selection
      this.complete(t);
      box.fadeOut(() => this.boxes.delete(box));
    } finally {
      agent.stick(null);
      agent.busy = false;
      if (this.halted) box.destroy();
      // state can change during the awaits above (skip / auto-complete)
      if ((t.state as Target["state"]) !== "done") this.complete(t);
      this.syncDots();
    }
  }

  private enter(agent: Agent, near: Element) {
    const r = near.getBoundingClientRect();
    const fromLeft = r.left + r.width / 2 < window.innerWidth / 2;
    agent.place({ x: fromLeft ? -40 : window.innerWidth + 40, y: rand(0.2, 0.8) * window.innerHeight });
    agent.show();
    this.ensureLoop();
  }

  private async exit(agent: Agent) {
    const p = agent.position;
    agent.busy = true;
    await agent.moveTo({ x: p.x < window.innerWidth / 2 ? -60 : window.innerWidth + 60, y: p.y + rand(-80, 80) }, { overshoot: false });
    agent.hide();
    agent.busy = false;
    this.syncDots();
  }

  /** Nothing left to do right now: send agents home, tuck the HUD away. */
  private maybeIdle() {
    const busy = this.sections.some((s) => s.running > 0 || s.queue.length > 0);
    if (busy) return;
    window.clearTimeout(this.idleTimer);
    if (this.done >= this.targets.length) {
      this.hud.finish();
      this.agents.filter((a) => a.visible && !a.busy).forEach((a) => this.exit(a));
      this.teardownObservers();
      return;
    }
    this.idleTimer = window.setTimeout(() => {
      this.agents.filter((a) => a.visible && !a.busy).forEach((a) => this.exit(a));
      this.hud.hideSoon(1500);
    }, 900);
  }

  private complete(t: Target) {
    if (t.state === "done") return;
    if (t.state === "waiting") this.targetIO?.unobserve(t.el);
    const q = t.section.queue.indexOf(t);
    if (q >= 0) t.section.queue.splice(q, 1);
    t.state = "done";
    t.typer?.finish();
    if (t.el.classList.contains("lb-pending")) {
      t.el.classList.add("lb-revealing");
      t.el.classList.remove("lb-pending");
      window.setTimeout(() => t.el.classList.remove("lb-revealing"), 450);
    }
    this.done++;
    this.hud.setDone(this.done * LAYERS_PER_TARGET);
    this.ensureLoop();
  }

  private completeSection(s: Section) {
    s.targets.forEach((t) => {
      if (t.state !== "running") this.complete(t);
    });
    this.checkSection(s);
    this.maybeIdle();
  }

  private checkSection(s: Section) {
    if (s.state !== "done" && s.targets.every((t) => t.state === "done")) {
      s.state = "done";
      this.sectionIO?.unobserve(s.el);
    }
  }

  /** Skip: finish every animation instantly. */
  skip() {
    if (this.halted) return;
    this.halted = true;
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers.clear();
    this.wakers.forEach((w) => w());
    this.wakers.clear();
    this.targets.forEach((t) => this.complete(t));
    this.sections.forEach((s) => (s.state = "done"));
    this.boxes.forEach((b) => b.destroy());
    this.boxes.clear();
    this.carets.forEach((c) => c.el.remove());
    this.carets.clear();
    this.agents.forEach((a) => {
      a.cancel();
      a.hide();
    });
    this.syncDots();
    this.teardownObservers();
    this.hud.finish();
  }

  private syncDots() {
    this.hud.setAgents(this.agents.filter((a) => a.visible).map((a) => a.color));
  }

  // ── one rAF loop for everything: read all positions, then write ──
  private ensureLoop() {
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.raf = 0;
    const live = this.agents.filter((a) => a.visible);
    // read phase
    live.forEach((a) => a.compute(now));
    this.boxes.forEach((b) => b.measure());
    this.carets.forEach((c) => c.typer.measureCaret());
    // write phase
    live.forEach((a) => a.render());
    this.boxes.forEach((b) => b.render());
    this.carets.forEach((c) => {
      const box = c.typer.caretBox;
      if (!box) return;
      c.el.style.height = `${box.h}px`;
      c.el.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    });
    this.hud.update();
    if (live.length || this.boxes.size || this.carets.size || this.hud.animating) this.ensureLoop();
  };

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      if (this.halted) return resolve();
      const wake = () => {
        window.clearTimeout(id);
        this.timers.delete(id);
        this.wakers.delete(wake);
        resolve();
      };
      const id = window.setTimeout(wake, ms);
      this.timers.add(id);
      this.wakers.add(wake);
    });
  }

  private later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
  }

  private teardownObservers() {
    this.sectionIO?.disconnect();
    this.targetIO?.disconnect();
    this.readyMO?.disconnect();
    this.sectionIO = this.targetIO = null;
    this.readyMO = null;
  }

  /** Unmount: stop everything and leave the page exactly as it was. */
  destroy() {
    this.halted = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.idleTimer);
    this.timers.forEach((id) => window.clearTimeout(id));
    this.wakers.forEach((w) => w());
    this.teardownObservers();
    this.targets.forEach((t) => {
      t.typer?.finish();
      t.el.classList.remove("lb-pending", "lb-revealing");
    });
    disposeTyping();
    this.agents.forEach((a) => a.destroy());
    this.boxes.forEach((b) => b.destroy());
    this.layer.remove();
    this.hud.destroy();
    document.documentElement.classList.remove("lb-on");
  }
}
