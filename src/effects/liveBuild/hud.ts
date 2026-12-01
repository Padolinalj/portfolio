const STAGES = ["Layout", "Styling", "Tooling", "Done"];

type HUDOptions = { stages?: string[]; onReplay?: () => void };

/**
 * Bottom-centre glassy pill: active agent dots, "6 agents · 127 / 364 layers",
 * a thin progress bar, a status chip and a Skip button. The count rises smoothly.
 * Lives outside the aria-hidden overlay so the Skip button stays reachable.
 */
export class HUD {
  readonly el: HTMLDivElement;
  private readonly dots: HTMLSpanElement;
  private readonly count: HTMLSpanElement;
  private readonly fill: HTMLElement;
  private readonly chip: HTMLSpanElement;
  private readonly skip: HTMLButtonElement;

  private totalLayers = 0;
  private doneLayers = 0;
  private shown = 0;
  private agentCount = 0;
  private complete = false;
  private hideTimer = 0;
  private readonly stages: string[];
  private readonly replay: HTMLButtonElement | null = null;
  animating = false;

  constructor(touch: boolean, onSkip: () => void, opts: HUDOptions = {}) {
    this.stages = opts.stages ?? STAGES;
    const el = document.createElement("div");
    el.className = `lb-hud${touch ? " is-touch" : ""}`;
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", "Page build animation");
    el.innerHTML =
      '<span class="lb-hud-dots" aria-hidden="true"></span><span class="lb-hud-count" aria-hidden="true"></span><span class="lb-hud-bar" aria-hidden="true"><i></i></span><span class="lb-hud-chip" aria-hidden="true">Layout</span>';
    const skip = document.createElement("button");
    skip.type = "button";
    skip.className = "lb-hud-skip";
    skip.textContent = "Skip";
    skip.setAttribute("aria-label", "Skip the build animation and show everything");
    skip.addEventListener("click", onSkip);
    el.append(skip);
    if (opts.onReplay) {
      const replay = document.createElement("button");
      replay.type = "button";
      replay.className = "lb-hud-skip lb-hud-replay";
      replay.textContent = "Replay";
      replay.setAttribute("aria-label", "Replay the intro build animation");
      replay.hidden = true; // shown once the build is complete
      replay.addEventListener("click", opts.onReplay);
      el.append(replay);
      this.replay = replay;
    }
    document.body.append(el);

    this.el = el;
    this.dots = el.querySelector(".lb-hud-dots")!;
    this.count = el.querySelector(".lb-hud-count")!;
    this.fill = el.querySelector(".lb-hud-bar i")!;
    this.chip = el.querySelector(".lb-hud-chip")!;
    this.skip = skip;
  }

  setTotals(totalLayers: number, agentCount: number) {
    this.totalLayers = totalLayers;
    this.agentCount = agentCount;
    this.animating = true;
  }

  setDone(doneLayers: number) {
    this.doneLayers = doneLayers;
    this.animating = true;
  }

  setAgents(colors: string[]) {
    this.dots.replaceChildren(
      ...colors.map((c) => {
        const d = document.createElement("i");
        d.style.background = c;
        return d;
      }),
    );
  }

  show() {
    if (this.complete) return;
    window.clearTimeout(this.hideTimer);
    this.el.classList.add("is-shown");
  }

  hideSoon(ms: number) {
    if (this.complete) return;
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.el.classList.remove("is-shown"), ms);
  }

  finish() {
    if (this.complete) return;
    this.doneLayers = this.totalLayers;
    this.shown = this.totalLayers;
    this.animating = true;
    this.update();
    this.complete = true;
    window.clearTimeout(this.hideTimer);
    this.el.classList.add("is-shown", "is-complete");
    this.count.textContent = "Build complete";
    this.chip.textContent = this.stages[this.stages.length - 1];
    this.skip.hidden = true;
    if (this.replay) this.replay.hidden = false;
    this.hideTimer = window.setTimeout(() => this.el.classList.remove("is-shown"), 2000);
  }

  /** Called every frame while animating: ease the counter toward the real value. */
  update() {
    if (!this.animating || this.complete) return;
    this.shown += (this.doneLayers - this.shown) * 0.12;
    if (Math.abs(this.doneLayers - this.shown) < 0.5) {
      this.shown = this.doneLayers;
      this.animating = false;
    }
    const p = this.totalLayers ? this.shown / this.totalLayers : 0;
    this.count.textContent = `${this.agentCount} agents · ${Math.round(this.shown)} / ${this.totalLayers} layers`;
    this.fill.style.transform = `scaleX(${p.toFixed(3)})`;
    const last = this.stages.length - 1;
    this.chip.textContent = this.stages[p >= 1 ? last : Math.min(last - 1, Math.floor(p * last))];
  }

  /** Hide right away (e.g. the visitor scrolled during the intro). */
  hideNow() {
    window.clearTimeout(this.hideTimer);
    this.el.classList.remove("is-shown");
  }

  destroy() {
    window.clearTimeout(this.hideTimer);
    this.el.remove();
  }
}
