"use client";

import { useEffect } from "react";
import { startLiveBuild } from "./index";
import "./liveBuild.css";

/** Mount once on a page that has [data-agent-section] / [data-agent] markup. Renders nothing itself. */
export function LiveBuild() {
  useEffect(() => startLiveBuild(), []);
  return null;
}
