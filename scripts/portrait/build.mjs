// Builds the 3D scan-portrait assets from your photo.
//
//   npm run portrait                      (uses public/images/portrait.png)
//   npm run portrait -- path/to/photo.png
//
// Needs Microsoft Edge or Google Chrome installed, and an internet connection
// (to download the MediaPipe face model). The photo itself never leaves your PC.
// Output → public/portrait/photo.webp (transparent cut-out) + depth.png (height map)

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.env.PORTRAIT_ROOT ?? path.join(here, "../.."));
const source = path.resolve(process.argv[2] ?? path.join(root, "public/images/portrait.png"));
const outDir = path.join(root, "public/portrait");
const ORIGIN = "https://portrait.local";

let chromium;
try {
  ({ chromium } = await import("playwright-core"));
} catch {
  console.error("Missing dev dependency. Run this once first:  npm install -D playwright-core");
  process.exit(1);
}

async function launch() {
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch {
      /* try the next browser */
    }
  }
  throw new Error("Could not start Microsoft Edge or Google Chrome.");
}

const browser = await launch();
try {
  const page = await browser.newPage();
  const photo = await readFile(source);
  const script = await readFile(path.join(here, "generate.js"));
  const mime = source.toLowerCase().endsWith(".png") ? "image/png" : source.toLowerCase().endsWith(".webp") ? "image/webp" : "image/jpeg";
  await page.route(`${ORIGIN}/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/portrait.png") return route.fulfill({ body: photo, contentType: mime });
    if (p === "/generate.js") return route.fulfill({ body: script, contentType: "text/javascript" });
    return route.fulfill({ body: '<!doctype html><script type="module" src="/generate.js"></script>', contentType: "text/html" });
  });
  page.on("console", (m) => m.type() === "error" && console.error("[page]", m.text()));
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => window.__result || window.__error, null, { timeout: 180_000 });
  const error = await page.evaluate(() => window.__error);
  if (error) throw new Error(error);
  const { stats, photo: photoUrl, depth } = await page.evaluate(() => window.__result);

  await mkdir(outDir, { recursive: true });
  const fromDataUrl = (u) => Buffer.from(u.split(",")[1], "base64");
  await writeFile(path.join(outDir, "photo.webp"), fromDataUrl(photoUrl));
  await writeFile(path.join(outDir, "depth.png"), fromDataUrl(depth));
  console.log(`Depth from ${stats.landmarks} face landmarks + ${stats.vertices - stats.landmarks} outline points`);
  console.log(`Written to ${path.relative(root, outDir)}`);
} finally {
  await browser.close();
}
