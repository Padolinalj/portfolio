/**
 * Fired on window by the Director the moment an agent starts drawing a selection,
 * so other visuals (e.g. the hero grid "snapping") follow the same timeline.
 */
export const LIVEBUILD_SELECT = "livebuild:select";

/** Fire on window to replay the hero intro (HUD "Replay" button, footer link). */
export const LIVEBUILD_REPLAY = "livebuild:replay";

export type LiveBuildSelectDetail = {
  /** the real element being selected */
  el: HTMLElement;
  /** the agent's colour */
  color: string;
  /** how long the selection takes to draw (ms) */
  ms: number;
};
