# Live build canvas

As you scroll, small collaborative cursors ("Lj", "UI", "API", "QA", "Motion", "Data") fly in, draw a Figma-style selection around real elements, type their text in, and then reveal them. A floating HUD at the bottom shows the build progress and has a **Skip** button.

The effect is turned off with reduced motion: there are no agents and no HUD, and content simply shows.

## How to tag an element

Add attributes to **real** elements. Every target must sit inside a section marked `data-agent-section`.

```tsx
<section data-agent-section>                        {/* plays once when ~25% is on screen */}
  <h2 data-agent="type">Things I've shipped.</h2>   {/* types the text in */}
  <article data-agent="box" data-agent-label="Project card">…</article>
  <span data-agent="logo">TypeScript</span>          {/* quick box + snap */}
</section>
```

| Attribute | What it does |
| --- | --- |
| `data-agent-section` | A group that builds together, once. If you scroll past it quickly, the rest of it finishes instantly. |
| `data-agent="box"` | Draws a selection (border, 4 handles, real size "320 × 180"), holds it briefly, then reveals the element. |
| `data-agent="type"` | Types the element's text in character by character, with an I-beam caret. |
| `data-agent="logo"` | A fast box-and-snap. Logos that are off screen when the section starts appear straight away. |
| `data-agent-label="…"` | Optional name tag shown above the selection. |

Things to know:
- **Nesting works.** A target inside another target (e.g. a title inside a card) waits until its parent is done.
- **Targets off screen** when their section starts are queued when they scroll into view. This covers things like cards further along the horizontal Work track.
- **For headings,** `<RevealHeading agent>` adds `data-agent="type"` for you.

## How it works

| File | Role |
| --- | --- |
| `LiveBuild.tsx` | Mount once per page (it is in `src/app/page.tsx`). Renders nothing. |
| `index.ts` | `startLiveBuild()`. It skips reduced motion and returns a cleanup function. |
| `director.ts` | Finds the targets, watches sections (IntersectionObserver), queues targets in reading order, assigns them round-robin to free agents (at most 2 actions per section), runs one rAF loop, and handles auto-complete and Skip. |
| `agent.ts` | One cursor. It moves with `translate3d` along a curved path (quadratic bezier with a random bend), eases in and out, overshoots a little, and drifts while idle. |
| `selectionBox.ts` | The selection rectangle. It sticks to its element as the page scrolls. |
| `typer.ts` | Typing via the CSS Custom Highlight API. |
| `hud.ts` | The progress pill and the Skip button. |
| `liveBuild.css` | All styles. |

**Typing never changes the DOM.** The real text stays in the HTML for SEO and screen readers, and nothing shifts. The characters not yet typed are covered by a `::highlight(lb-untyped)` that paints them transparent. In browsers without that API, `type` targets fall back to a `box` selection.

**If JavaScript fails, content still shows.** The "not built yet" state (`.lb-pending`: opacity 0.15, 8px lower) only applies once the module has started (`html.lb-on`). Unmounting, Skip or any error reveals everything.

**Performance.** There is one rAF loop, and it runs only while something is on screen. Each frame reads all positions first, then writes. Only transform and opacity change on content. The overlay is `position: fixed` with `contain: strict` and `aria-hidden`.

**Layers.** The overlay sits at `z-index: 115`, above the navbar (100) and below the scroll progress bar (120) and the case-study modal (130).

## Tuning

| What | Where |
| --- | --- |
| Agent names and colours | `ROSTER` in `director.ts` |
| Max actions per section | `MAX_PARALLEL` in `director.ts` |
| Delay after the intro | `START_DELAY` in `director.ts` |
| Layer multiplier for the HUD | `LAYERS_PER_TARGET` in `director.ts` |
| Typing speed | `type()` in `typer.ts` (30–60ms per char; long lines speed up) |
| Move speed | `moveTo()` in `agent.ts` (500–900ms on desktop, 320–560ms on touch) |
