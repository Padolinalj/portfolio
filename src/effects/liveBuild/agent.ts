import { clamp, easeInOutCubic, quad, rand, type Point } from "./tween";

type Motion = {
  from: Point;
  to: () => Point;
  bend: number;
  overshoot: number;
  t0: number;
  dur: number;
  resolve: () => void;
};

/**
 * One collaborative cursor: an arrow + a name pill in its own colour.
 * Moves only with transform (translate3d) along a slightly curved path, with a
 * tiny overshoot, and drifts a few px while idle. Updated by the Director's
 * single rAF loop in two phases: compute() (reads) then render() (writes).
 */
export class Agent {
  readonly el: HTMLDivElement;
  busy = false;
  visible = false;

  private pos: Point = { x: -80, y: -80 };
  private out: Point = { x: -80, y: -80 };
  private motion: Motion | null = null;
  private follow: (() => Point) | null = null;
  private readonly phase = rand(0, Math.PI * 2);

  constructor(
    layer: HTMLElement,
    readonly name: string,
    readonly color: string,
    private readonly touch: boolean,
  ) {
    const el = document.createElement("div");
    el.className = "lb-agent";
    el.style.setProperty("--c", color);
    el.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2 3 19.5 8.2 14.6 11.6 21.6 14.6 20.2 11.3 13.3 18.4 13.3Z" fill="var(--c)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const pill = document.createElement("span");
    pill.className = "lb-agent-pill";
    pill.textContent = name;
    el.append(pill);
    layer.append(el);
    this.el = el;
  }

  place(p: Point) {
    this.pos = { ...p };
    this.out = { ...p };
  }

  show() {
    this.visible = true;
    this.el.classList.add("is-on");
  }

  hide() {
    this.visible = false;
    this.el.classList.remove("is-on");
  }

  /** Fly to a (possibly moving) point. Resolves when it arrives. */
  moveTo(to: Point | (() => Point), opts: { dur?: number; overshoot?: boolean } = {}): Promise<void> {
    const get = typeof to === "function" ? to : () => to;
    this.follow = null;
    this.motion?.resolve();
    const dur = opts.dur ?? (this.touch ? rand(320, 560) : rand(500, 900));
    return new Promise((resolve) => {
      this.motion = {
        from: { ...this.pos },
        to: get,
        bend: rand(-0.22, 0.22),
        overshoot: opts.overshoot === false ? 0 : rand(3, 7),
        t0: performance.now(),
        dur,
        resolve,
      };
    });
  }

  /** Stay glued to a moving point (e.g. an element's corner while the page scrolls). */
  stick(fn: (() => Point) | null) {
    this.follow = fn;
  }

  /** Stop any motion now (Skip). */
  cancel() {
    const m = this.motion;
    this.motion = null;
    this.follow = null;
    m?.resolve();
  }

  /** Phase 1: read positions and work out where to be this frame. */
  compute(now: number) {
    const m = this.motion;
    if (m) {
      const t = clamp((now - m.t0) / m.dur, 0, 1);
      const to = m.to();
      const dx = to.x - m.from.x;
      const dy = to.y - m.from.y;
      const ctrl = { x: m.from.x + dx / 2 - dy * m.bend, y: m.from.y + dy / 2 + dx * m.bend };
      const p = quad(m.from, ctrl, to, easeInOutCubic(t));
      // tiny overshoot past the target near the end, then settle
      const len = Math.hypot(dx, dy) || 1;
      const os = m.overshoot * Math.sin(Math.PI * clamp((t - 0.72) / 0.28, 0, 1));
      p.x += (dx / len) * os;
      p.y += (dy / len) * os;
      this.pos = t >= 1 ? to : p;
      this.out = this.pos;
      if (t >= 1) {
        this.motion = null;
        m.resolve();
      }
      return;
    }
    if (this.follow) this.pos = this.follow();
    // idle drift: a few px, so it never looks frozen
    const a = now / 900 + this.phase;
    this.out = { x: this.pos.x + Math.sin(a) * 2.5, y: this.pos.y + Math.cos(a * 0.8) * 2 };
  }

  /** Phase 2: write. */
  render() {
    this.el.style.transform = `translate3d(${this.out.x.toFixed(1)}px, ${this.out.y.toFixed(1)}px, 0)`;
  }

  get position(): Point {
    return { ...this.pos };
  }

  destroy() {
    this.cancel();
    this.el.remove();
  }
}
