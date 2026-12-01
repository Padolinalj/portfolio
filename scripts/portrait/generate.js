// Runs INSIDE a headless browser page (see build.mjs). Turns one front-facing
// portrait into a 2.5D wireframe mesh:
//   1. MediaPipe Face Landmarker → 478 face landmarks with relative depth
//   2. Background flood-fill → silhouette (hair, neck, shoulders)
//   3. Contour + Poisson-style interior points → Delaunay triangulation
//   4. Depth: landmarks on the face, a rounded "inflation" everywhere else
//   5. Output: a transparent cut-out photo + a smooth depth map for the 3D scan
// The photo is only processed locally; just the public model/libraries are downloaded.

import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import Delaunator from "https://cdn.jsdelivr.net/npm/delaunator@5.0.1/+esm";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const cfg = {
  bgMin: 222, // a background pixel is near-white…
  bgChroma: 22, // …and nearly grey
  inset: 3, // interior/feature points stay this many px inside the silhouette
  margin: 8, // the mesh outline sits this many px outside the silhouette (the photo matte is the real edge)
  contourSpacing: 14,
  featureSpacing: 17, // points along strong edges (collar, lapels, hairline, ears)
  featureShare: 0.1, // strongest 10% of edge pixels count as features
  nearFaceSpacing: 22,
  farSpacing: 46,
  headRadius: 200, // depth profile radius for hair/neck/shoulders (px)
  matteWidth: 10, // px band along the outline that gets a soft, decontaminated edge
  depthWidth: 512, // depth map resolution (the 3D plane only samples 129×129)
};

function orderLoop(connections) {
  const next = new Map(connections.map((c) => [c.start, c.end]));
  const start = connections[0].start;
  const loop = [start];
  let cur = next.get(start);
  while (cur !== undefined && cur !== start && loop.length <= connections.length) {
    loop.push(cur);
    cur = next.get(cur);
  }
  return loop;
}

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const img = new Image();
  img.src = "/portrait.png";
  await img.decode();
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, W, H).data;
  const N = W * H;

  // ── 1. Face landmarks ──────────────────────────────────────────────
  const fileset = await FilesetResolver.forVisionTasks(WASM);
  const landmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL, delegate: "CPU" },
    runningMode: "IMAGE",
    numFaces: 1,
  });
  const result = landmarker.detect(img);
  if (!result.faceLandmarks?.length) throw new Error("No face found in the portrait.");
  const lms = result.faceLandmarks[0].map((p) => ({ x: p.x * W, y: p.y * H, z: -p.z * W }));
  const ovalIdx = orderLoop(FaceLandmarker.FACE_LANDMARKS_FACE_OVAL);
  const oval = ovalIdx.map((i) => [lms[i].x, lms[i].y]);

  // ── 2. Silhouette: flood-fill the white background from top/left/right ──
  const bg = new Uint8Array(N);
  const isBgLike = (i) => {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    return mn > cfg.bgMin && mx - mn < cfg.bgChroma;
  };
  const stack = new Int32Array(N);
  let sp = 0;
  const push = (i) => {
    if (!bg[i] && isBgLike(i)) {
      bg[i] = 1;
      stack[sp++] = i;
    }
  };
  for (let x = 0; x < W; x++) push(x);
  for (let y = 0; y < H; y++) {
    push(y * W);
    push(y * W + W - 1);
  }
  while (sp) {
    const i = stack[--sp];
    const x = i % W, y = (i / W) | 0;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (y > 0) push(i - W);
    if (y < H - 1) push(i + W);
  }

  // Chamfer distance (px) from the background. Off-image neighbours are ignored,
  // so the body continues past the left/right/bottom edges.
  // Two-pass chamfer distance (px) to the nearest pixel where zero[i] is set.
  // Off-image neighbours are ignored, so the body continues past the frame edges.
  const chamfer = (zero) => {
    const d = new Float32Array(N);
    for (let i = 0; i < N; i++) d[i] = zero(i) ? 0 : 1e9;
    const A = 1, D = Math.SQRT2;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let v = d[i];
        if (!v) continue;
        if (x > 0) v = Math.min(v, d[i - 1] + A);
        if (y > 0) {
          v = Math.min(v, d[i - W] + A);
          if (x > 0) v = Math.min(v, d[i - W - 1] + D);
          if (x < W - 1) v = Math.min(v, d[i - W + 1] + D);
        }
        d[i] = v;
      }
    for (let y = H - 1; y >= 0; y--)
      for (let x = W - 1; x >= 0; x--) {
        const i = y * W + x;
        let v = d[i];
        if (!v) continue;
        if (x < W - 1) v = Math.min(v, d[i + 1] + A);
        if (y < H - 1) {
          v = Math.min(v, d[i + W] + A);
          if (x < W - 1) v = Math.min(v, d[i + W + 1] + D);
          if (x > 0) v = Math.min(v, d[i + W - 1] + D);
        }
        d[i] = v;
      }
    return d;
  };
  const dist = chamfer((i) => bg[i]); // inside the subject: distance to background
  const outDist = chamfer((i) => !bg[i]); // in the background: distance to the subject
  const at = (arr, x, y) => arr[Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))];
  const distAt = (x, y) => at(dist, x, y);
  // The mesh reaches slightly past the subject, so the photo's own soft matte
  // (not the triangle outline) defines the edge of the hair.
  const inMesh = (x, y) => distAt(x, y) > 0 || at(outDist, x, y) <= cfg.margin;
  // Looser test for keeping triangles, so no facet along a curved outline is dropped.
  const inLoose = (x, y) => distAt(x, y) > 0 || at(outDist, x, y) <= cfg.margin * 2.5;
  const inside = (x, y) => distAt(x, y) >= cfg.inset;
  const R = cfg.headRadius;
  const inflate = (d) => (d >= R ? R : Math.sqrt(Math.max(0, d * (2 * R - d))));

  // ── 3. Points ────────────────────────────────────────────────────────
  const pts = []; // {x, y, z|null, lm}
  const CELL = 40;
  const grid = new Map();
  const key = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  const add = (p) => {
    pts.push(p);
    const k = key(p.x, p.y);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(p);
  };
  const tooClose = (x, y, r) => {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let gx = cx - 1; gx <= cx + 1; gx++)
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const cell = grid.get(`${gx},${gy}`);
        if (!cell) continue;
        for (const p of cell) if ((p.x - x) ** 2 + (p.y - y) ** 2 < r * r) return true;
      }
    return false;
  };

  lms.forEach((l) => add({ x: l.x, y: l.y, z: l.z, lm: true }));

  const distToOval = (x, y) => {
    let m = Infinity;
    for (const [ox, oy] of oval) m = Math.min(m, Math.hypot(ox - x, oy - y));
    return m;
  };
  const inFace = (x, y) => pointInPolygon(x, y, oval);
  const spacingAt = (x, y) =>
    cfg.nearFaceSpacing + Math.min(1, distToOval(x, y) / 220) * (cfg.farSpacing - cfg.nearFaceSpacing);

  const rand = mulberry32(7);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Mesh outline
  const contour = [];
  for (let y = 1; y < H - 1; y += 1)
    for (let x = 1; x < W - 1; x += 1) {
      if (!inMesh(x, y)) continue;
      if (!inMesh(x - 1, y) || !inMesh(x + 1, y) || !inMesh(x, y - 1) || !inMesh(x, y + 1)) contour.push([x, y]);
    }
  for (const [x, y] of shuffle(contour)) {
    if (inFace(x, y)) continue;
    if (!tooClose(x, y, cfg.contourSpacing)) add({ x, y, z: null, lm: false });
  }

  // Image frame edges where the body is cut off (left / right / bottom)
  const edgeStep = 26;
  for (let y = 0; y <= H; y += edgeStep) {
    for (const x of [0, W - 1]) if (inMesh(x, Math.min(y, H - 1)) && !tooClose(x, y, edgeStep * 0.6)) add({ x, y: Math.min(y, H - 1), z: null, lm: false });
  }
  for (let x = 0; x <= W; x += edgeStep) {
    const xx = Math.min(x, W - 1);
    if (inMesh(xx, H - 1) && !tooClose(xx, H - 1, edgeStep * 0.6)) add({ x: xx, y: H - 1, z: null, lm: false });
  }
  for (const [x, y] of [[0, H - 1], [W - 1, H - 1]]) if (inMesh(x, y)) add({ x, y, z: null, lm: false });

  // Feature edges: Sobel on a blurred luminance image, strongest gradients first.
  const lum = new Float32Array(N);
  for (let i = 0; i < N; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const blur = (src) => {
    const tmp = new Float32Array(N), dst = new Float32Array(N);
    const r = 3;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let s = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const xx = x + k;
          if (xx >= 0 && xx < W) {
            s += src[y * W + xx];
            n++;
          }
        }
        tmp[y * W + x] = s / n;
      }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let s = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const yy = y + k;
          if (yy >= 0 && yy < H) {
            s += tmp[yy * W + x];
            n++;
          }
        }
        dst[y * W + x] = s / n;
      }
    return dst;
  };
  const sm = blur(lum);
  const feats = [];
  for (let y = 2; y < H - 2; y += 2)
    for (let x = 2; x < W - 2; x += 2) {
      if (distAt(x, y) < cfg.inset + 6 || inFace(x, y)) continue;
      const i = y * W + x;
      const gx = sm[i + 1] - sm[i - 1], gy = sm[i + W] - sm[i - W];
      feats.push([x, y, gx * gx + gy * gy]);
    }
  feats.sort((a, b) => b[2] - a[2]);
  for (const [x, y] of feats.slice(0, Math.floor(feats.length * cfg.featureShare)))
    if (!tooClose(x, y, cfg.featureSpacing)) add({ x, y, z: null, lm: false });

  // Interior: jittered candidates, variable spacing (denser near the face)
  const cands = [];
  for (let y = 4; y < H - 2; y += 7)
    for (let x = 4; x < W - 2; x += 7) cands.push([x + (rand() - 0.5) * 6, y + (rand() - 0.5) * 6]);
  for (const [x, y] of shuffle(cands)) {
    if (!inside(x, y) || inFace(x, y)) continue;
    if (!tooClose(x, y, spacingAt(x, y))) add({ x, y, z: null, lm: false });
  }

  // ── 4. Triangulate + filter ──────────────────────────────────────────
  const del = Delaunator.from(pts, (p) => p.x, (p) => p.y);
  const tris = [];
  const edgeOk = (a, b) => {
    const len = Math.hypot(a.x - b.x, a.y - b.y);
    if (len > 160) return false;
    for (const t of [0.25, 0.5, 0.75]) if (!inLoose(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    return true;
  };
  for (let t = 0; t < del.triangles.length; t += 3) {
    const [a, b, c] = [pts[del.triangles[t]], pts[del.triangles[t + 1]], pts[del.triangles[t + 2]]];
    const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3;
    if (!inLoose(cx, cy)) continue;
    if (!edgeOk(a, b) || !edgeOk(b, c) || !edgeOk(c, a)) continue;
    tris.push(del.triangles[t], del.triangles[t + 1], del.triangles[t + 2]);
  }

  // Keep only used vertices
  const remap = new Map();
  const verts = [];
  const indices = tris.map((i) => {
    if (!remap.has(i)) {
      remap.set(i, verts.length);
      verts.push(pts[i]);
    }
    return remap.get(i);
  });

  // ── 5. Depth ─────────────────────────────────────────────────────────
  for (const v of verts) if (!v.lm) v.z = inflate(distAt(v.x, v.y));
  // Lift the landmark depths so the face rim meets the surrounding head surface.
  let off = 0;
  for (const i of ovalIdx) off += inflate(distAt(lms[i].x, lms[i].y)) - lms[i].z;
  off /= ovalIdx.length;
  for (const v of verts) if (v.lm) v.z += off;

  // Relax non-landmark depth next to the face so the seam is smooth.
  const nbrs = verts.map(() => new Set());
  for (let t = 0; t < indices.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      nbrs[a].add(b);
      nbrs[b].add(a);
    }
  const relax = verts.map((v) => !v.lm && distToOval(v.x, v.y) < 160);
  for (let it = 0; it < 10; it++) {
    const next = verts.map((v) => v.z);
    verts.forEach((v, i) => {
      if (!relax[i] || !nbrs[i].size) return;
      let s = 0;
      for (const j of nbrs[i]) s += verts[j].z;
      next[i] = 0.5 * v.z + 0.5 * (s / nbrs[i].size);
    });
    verts.forEach((v, i) => (v.z = next[i]));
  }

  // ── 6. Depth map ────────────────────────────────────────────────────
  // Rasterise the relief mesh into a smooth greyscale height map (white = nearest).
  const zbuf = new Float32Array(N);
  for (let t = 0; t < indices.length; t += 3) {
    const A = verts[indices[t]], B = verts[indices[t + 1]], C = verts[indices[t + 2]];
    const minX = Math.max(0, Math.floor(Math.min(A.x, B.x, C.x))), maxX = Math.min(W - 1, Math.ceil(Math.max(A.x, B.x, C.x)));
    const minY = Math.max(0, Math.floor(Math.min(A.y, B.y, C.y))), maxY = Math.min(H - 1, Math.ceil(Math.max(A.y, B.y, C.y)));
    const den = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y);
    if (!den) continue;
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const w1 = ((B.y - C.y) * (x - C.x) + (C.x - B.x) * (y - C.y)) / den;
        const w2 = ((C.y - A.y) * (x - C.x) + (A.x - C.x) * (y - C.y)) / den;
        const w3 = 1 - w1 - w2;
        if (w1 < -0.01 || w2 < -0.01 || w3 < -0.01) continue;
        const z = Math.max(0, w1 * A.z + w2 * B.z + w3 * C.z);
        const i = y * W + x;
        if (z > zbuf[i]) zbuf[i] = z;
      }
  }
  // Fill pixels no triangle covered (thin seams) with the rounded head surface.
  for (let i = 0; i < N; i++) if (!bg[i] && zbuf[i] === 0) zbuf[i] = inflate(dist[i]);
  let zmax = 0;
  for (let i = 0; i < N; i++) if (!bg[i] && zbuf[i] > zmax) zmax = zbuf[i];
  const smooth = blur(blur(zbuf));

  // Photo matte: soft alpha along the outline. Estimate how much of each edge pixel
  // is the white backdrop and un-mix it, so hair strands stay fine with no halo.
  const alphaAt = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let a = 1;
    if (bg[i]) a = 0;
    else if (dist[i] < cfg.matteWidth) {
      const mn = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
      a = Math.min(1, Math.max(0, (252 - mn) / (252 - 110)));
    }
    alphaAt[i] = a;
  }

  const toCanvas = (fill, w = W, h = H) => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const cx = c.getContext("2d");
    const img = cx.createImageData(W, H);
    fill(img.data);
    cx.putImageData(img, 0, 0);
    if (w === W) return c;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ox = out.getContext("2d");
    ox.imageSmoothingQuality = "high";
    ox.drawImage(c, 0, 0, w, h);
    return out;
  };

  // Transparent cut-out photo: C = a·F + (1 − a)·255  →  F = (C − (1 − a)·255) / a
  const photo = toCanvas((d) => {
    for (let i = 0; i < N; i++) {
      const a = alphaAt[i];
      for (let c = 0; c < 3; c++) d[i * 4 + c] = a > 0 ? Math.min(255, Math.max(0, (px[i * 4 + c] - (1 - a) * 255) / a)) : 0;
      d[i * 4 + 3] = Math.round(a * 255);
    }
  }).toDataURL("image/webp", 0.95);

  const dw = cfg.depthWidth, dh = Math.round((H / W) * dw);
  const depth = toCanvas((d) => {
    for (let i = 0; i < N; i++) {
      const v = Math.round(Math.min(1, smooth[i] / zmax) * 255 * Math.min(1, alphaAt[i] * 1.5));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
      d[i * 4 + 3] = 255;
    }
  }, dw, dh).toDataURL("image/png");

  return {
    stats: { vertices: verts.length, triangles: indices.length / 3, landmarks: lms.length },
    photo,
    depth,
  };
}

main().then(
  (r) => (window.__result = r),
  (e) => (window.__error = String(e?.stack || e)),
);
