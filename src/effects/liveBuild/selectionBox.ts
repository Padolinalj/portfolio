/**
 * A Figma-style selection: 1px border in the agent's colour, 4 corner handles,
 * an optional name tag above and the real measured size ("320 × 180") below.
 * It sticks to its element: the Director calls measure() then render() every frame.
 */
export class SelectionBox {
  readonly el: HTMLDivElement;
  private readonly dim: HTMLSpanElement;
  private rect = { x: 0, y: 0, w: 0, h: 0 };
  private size = { w: -1, h: -1 };

  constructor(
    layer: HTMLElement,
    private readonly target: Element,
    color: string,
    label: string,
  ) {
    const el = document.createElement("div");
    el.className = "lb-box";
    el.style.setProperty("--c", color);
    el.innerHTML =
      '<div class="lb-box-frame"><i class="lb-h" style="left:-4px;top:-4px"></i><i class="lb-h" style="right:-4px;top:-4px"></i><i class="lb-h" style="left:-4px;bottom:-4px"></i><i class="lb-h" style="right:-4px;bottom:-4px"></i></div>';
    if (label) {
      const tag = document.createElement("span");
      tag.className = "lb-box-tag lb-box-label";
      tag.textContent = label;
      el.append(tag);
    }
    this.dim = document.createElement("span");
    this.dim.className = "lb-box-tag lb-box-dim";
    el.append(this.dim);
    layer.append(el);
    this.el = el;
  }

  measure() {
    const r = this.target.getBoundingClientRect();
    this.rect = { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  render() {
    const { x, y, w, h } = this.rect;
    if (Math.round(w) !== this.size.w || Math.round(h) !== this.size.h) {
      this.size = { w: Math.round(w), h: Math.round(h) };
      this.el.style.width = `${w}px`;
      this.el.style.height = `${h}px`;
      this.dim.textContent = `${this.size.w} × ${this.size.h}`;
    }
    this.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }

  /** Grow from the top-left corner to the opposite corner. */
  draw(ms: number) {
    this.el.style.setProperty("--lb-draw", `${ms}ms`);
    // next frame, so the scale(0) start state is painted first
    requestAnimationFrame(() => this.el.classList.add("is-drawn"));
  }

  fadeOut(onDone: () => void) {
    this.el.classList.add("is-out");
    window.setTimeout(() => {
      this.el.remove();
      onDone();
    }, 320);
  }

  destroy() {
    this.el.remove();
  }
}
