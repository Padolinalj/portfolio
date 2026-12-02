import { rand } from "./tween";

/*
 * Typing without touching the DOM: the real text stays in the HTML (SEO, screen
 * readers, React reconciliation, no layout shift). The not-yet-typed part is
 * covered by a CSS Custom Highlight ("lb-untyped") that paints it transparent,
 * and the highlighted range shrinks one character at a time.
 */

const HIGHLIGHT = "lb-untyped";
let registry: Highlight | null = null;
let users = 0; // the hero intro and the Director share one highlight

export const canType = (): boolean => typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

export function initTyping() {
  if (!canType()) return;
  users++;
  if (registry) return;
  registry = new Highlight();
  CSS.highlights.set(HIGHLIGHT, registry);
}

export function disposeTyping() {
  if (!registry) return;
  users = Math.max(0, users - 1);
  if (users) return;
  CSS.highlights.delete(HIGHLIGHT);
  registry = null;
}

export type CaretBox = { x: number; y: number; h: number };

export class Typer {
  readonly total: number;
  private readonly nodes: Text[];
  private readonly text: string;
  private readonly probe = document.createRange();
  private range: Range | null = null;
  private k = 0;
  private caret: CaretBox | null = null;

  /** `skip`: leave some text out (e.g. a decorative dot that pops in separately). */
  constructor(
    readonly target: Element,
    skip?: (node: Text) => boolean,
  ) {
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n as Text).length && !skip?.(n as Text)) nodes.push(n as Text);
    this.nodes = nodes;
    this.text = nodes.map((n) => n.data).join("");
    this.total = this.text.length;
  }

  /** Text node + offset of character `i`. */
  private at(i: number): [Text, number] {
    let rest = i;
    for (const n of this.nodes) {
      if (rest < n.length) return [n, rest];
      rest -= n.length;
    }
    const last = this.nodes[this.nodes.length - 1];
    return [last, last.length];
  }

  /** Show the first `k` characters, hide the rest. */
  setTyped(k: number) {
    this.k = k;
    if (this.range) registry?.delete(this.range);
    this.range = null;
    if (k >= this.total || !registry) return;
    const r = new Range();
    const [n, o] = this.at(k);
    const last = this.nodes[this.nodes.length - 1];
    r.setStart(n, o);
    r.setEnd(last, last.length);
    registry.add(r);
    this.range = r;
  }

  hideAll() {
    this.setTyped(0);
  }

  /** Reveal everything and drop the highlight. */
  finish() {
    this.setTyped(this.total);
  }

  /** Read phase: where the I-beam goes (right edge of the last typed char). */
  measureCaret() {
    if (!this.total) return;
    const first = this.k === 0;
    const [n, o] = this.at(first ? 0 : this.k - 1);
    if (o >= n.length) return;
    this.probe.setStart(n, o);
    this.probe.setEnd(n, o + 1);
    const rects = this.probe.getClientRects();
    const b = first ? rects[0] : rects[rects.length - 1];
    if (b && b.height) this.caret = { x: first ? b.left : b.right, y: b.top, h: b.height };
  }

  get caretBox(): CaretBox | null {
    return this.caret;
  }

  /** Type it in, 30–60ms per char with jitter and a small pause on spaces. */
  async type(wait: (ms: number) => Promise<void>, stopped: () => boolean) {
    const speed = this.total > 20 ? 20 / this.total : 1; // long lines type faster (each line ~1s max)
    for (let k = 1; k <= this.total; k++) {
      this.setTyped(k);
      const ch = this.text[k - 1];
      await wait((rand(30, 60) + (ch === " " ? 70 : 0)) * speed);
      if (stopped()) return;
    }
  }
}
