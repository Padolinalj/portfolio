"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/**
 * 3D "scan" of the profile photo (inspired by three.js' helpers example):
 * a 128×128 plane displaced by a depth map + photo brightness, a glowing scan
 * grid, VertexNormalsHelper-style normal lines, a BoxHelper-style bounding box
 * and a GridHelper floor. One uniform, `uProgress` (0 = scan, 1 = photo),
 * drives the whole morph: the relief flattens, the helpers fade out and the
 * real photo fades in.
 */

export const SCAN_ACCENT = "#00E5FF";
const SURFACE_SEGMENTS = 128; // the displaced plane
const GRID_SEGMENTS = 64; // visible scan lines (128 would blur into a solid sheet at ~320px)
const NORMAL_STRIDE = 4; // one normal line every 4 vertices of the 128 plane
const NORMAL_LENGTH = 0.09;
const RELIEF = 0.5; // world units at full depth (the plane is 2 units tall)
const MORPH_SECONDS = 1;

export type ScanInput = {
  /** 0 = scan, 1 = photo (the scene eases towards it) */
  target: number;
  /** cursor relative to the portrait centre, roughly -1..1 */
  pointer: { x: number; y: number };
};

type Props = {
  photoUrl: string;
  /** optional height map (white = near). Without it, depth comes from brightness only. */
  depthUrl?: string;
  input: React.RefObject<ScanInput>;
  active: boolean;
  onReady: () => void;
  onError: () => void;
};

type ScanData = {
  texture: THREE.Texture;
  aspect: number;
  surface: THREE.BufferGeometry;
  grid: THREE.BufferGeometry;
  normals: THREE.BufferGeometry;
  maxHeight: number;
};

// ── Data ──────────────────────────────────────────────────────────────

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${url}`));
    img.src = url;
  });
}

function pixels(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

/** Per-vertex height / mask / brightness for a (seg+1)² grid, row 0 = top. */
function sampleGrid(photo: HTMLImageElement, depth: HTMLImageElement | null, seg: number) {
  const n = seg + 1;
  const p = pixels(photo, n, n);
  const d = depth ? pixels(depth, n, n) : null;
  const height = new Float32Array(n * n);
  const mask = new Float32Array(n * n);
  const luma = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const a = p[i * 4 + 3] / 255;
    const l = (0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2]) / 255;
    const base = d ? d[i * 4] / 255 : l * 0.6;
    height[i] = Math.max(0, base + (l - 0.5) * 0.06 * a) * (d ? 1 : a);
    mask[i] = a;
    luma[i] = l;
  }
  return { n, height, mask, luma };
}

function buildScan(photo: HTMLImageElement, depth: HTMLImageElement | null): Omit<ScanData, "texture"> {
  const aspect = photo.naturalWidth / photo.naturalHeight;
  const w = aspect * 2;

  // Displaced surface
  const surface = new THREE.PlaneGeometry(w, 2, SURFACE_SEGMENTS, SURFACE_SEGMENTS);
  const s = sampleGrid(photo, depth, SURFACE_SEGMENTS);
  surface.setAttribute("aHeight", new THREE.BufferAttribute(s.height, 1));
  surface.setAttribute("aMask", new THREE.BufferAttribute(s.mask, 1));
  // Normals of the fully displaced relief (for the normal lines)
  const relief = surface.clone();
  const pos = relief.attributes.position.array as Float32Array;
  for (let i = 0; i < s.n * s.n; i++) pos[i * 3 + 2] = s.height[i] * RELIEF;
  relief.computeVertexNormals();
  const reliefNormals = relief.attributes.normal.array as Float32Array;
  surface.setAttribute("aNormal", new THREE.BufferAttribute(reliefNormals.slice(), 3));
  relief.dispose();

  // Scan grid: horizontal + vertical lines only (no triangle diagonals)
  const g = sampleGrid(photo, depth, GRID_SEGMENTS);
  const gp: number[] = [];
  const gh: number[] = [];
  const gm: number[] = [];
  const gl: number[] = [];
  const gIdx: number[] = [];
  for (let iy = 0; iy < g.n; iy++)
    for (let ix = 0; ix < g.n; ix++) {
      const i = iy * g.n + ix;
      gp.push((ix / GRID_SEGMENTS - 0.5) * w, 1 - (iy / GRID_SEGMENTS) * 2, 0);
      gh.push(g.height[i]);
      gm.push(g.mask[i]);
      gl.push(g.luma[i]);
      if (ix < GRID_SEGMENTS) gIdx.push(i, i + 1);
      if (iy < GRID_SEGMENTS) gIdx.push(i, i + g.n);
    }
  const grid = new THREE.BufferGeometry();
  grid.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
  grid.setAttribute("aHeight", new THREE.Float32BufferAttribute(gh, 1));
  grid.setAttribute("aMask", new THREE.Float32BufferAttribute(gm, 1));
  grid.setAttribute("aLuma", new THREE.Float32BufferAttribute(gl, 1));
  grid.setIndex(gIdx);

  // Helper lines on the subject: vertex normals (VertexNormalsHelper) and
  // tangents along +x (VertexTangentsHelper), like the three.js helpers example.
  const np: number[] = [];
  const nh: number[] = [];
  const nn: number[] = [];
  const ne: number[] = [];
  const nk: number[] = [];
  const surfPos = surface.attributes.position.array as Float32Array;
  const dx = w / SURFACE_SEGMENTS;
  const tangent = new THREE.Vector3();
  for (let iy = 0; iy < s.n; iy += NORMAL_STRIDE)
    for (let ix = NORMAL_STRIDE / 2; ix < s.n - 1; ix += NORMAL_STRIDE) {
      const i = iy * s.n + ix;
      if (s.mask[i] < 0.6) continue;
      tangent.set(2 * dx, 0, (s.height[i + 1] - s.height[i - 1]) * RELIEF).normalize();
      const dirs = [
        [reliefNormals[i * 3], reliefNormals[i * 3 + 1], reliefNormals[i * 3 + 2]],
        [tangent.x, tangent.y, tangent.z],
      ];
      dirs.forEach((dir, kind) => {
        for (const end of [0, 1]) {
          np.push(surfPos[i * 3], surfPos[i * 3 + 1], 0);
          nh.push(s.height[i]);
          nn.push(dir[0], dir[1], dir[2]);
          ne.push(end);
          nk.push(kind);
        }
      });
    }
  const normals = new THREE.BufferGeometry();
  normals.setAttribute("position", new THREE.Float32BufferAttribute(np, 3));
  normals.setAttribute("aHeight", new THREE.Float32BufferAttribute(nh, 1));
  normals.setAttribute("aDir", new THREE.Float32BufferAttribute(nn, 3));
  normals.setAttribute("aEnd", new THREE.Float32BufferAttribute(ne, 1));
  normals.setAttribute("aKind", new THREE.Float32BufferAttribute(nk, 1));

  let maxHeight = 0;
  for (const h of s.height) maxHeight = Math.max(maxHeight, h);
  return { aspect, surface, grid, normals, maxHeight };
}

function useScanData(photoUrl: string, depthUrl: string | undefined, onError: () => void) {
  const [data, setData] = useState<ScanData | null>(null);
  useEffect(() => {
    let cancelled = false;
    let built: ScanData | null = null;
    Promise.all([loadImage(photoUrl), depthUrl ? loadImage(depthUrl).catch(() => null) : Promise.resolve(null)])
      .then(([photo, depth]) => {
        if (cancelled) return;
        const texture = new THREE.Texture(photo);
        texture.colorSpace = THREE.NoColorSpace; // shown exactly as shot
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        built = { texture, ...buildScan(photo, depth) };
        setData(built);
      })
      .catch(() => !cancelled && onError());
    return () => {
      cancelled = true;
      if (built) {
        built.texture.dispose();
        built.surface.dispose();
        built.grid.dispose();
        built.normals.dispose();
      }
    };
  }, [photoUrl, depthUrl, onError]);
  return data;
}

// ── Shaders ───────────────────────────────────────────────────────────

const relief = /* glsl */ `
  uniform float uProgress;
  uniform float uRelief;
  attribute float aHeight;
  vec3 displaced(vec3 p) {
    return vec3(p.xy, aHeight * uRelief * (1.0 - uProgress));
  }
`;

const surfaceVertex = /* glsl */ `
  ${relief}
  attribute vec3 aNormal;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    // Relief normals while scanned, facing the camera once flat.
    vNormal = normalize(normalMatrix * normalize(mix(aNormal, vec3(0.0, 0.0, 1.0), uProgress)));
    vec4 mv = modelViewMatrix * vec4(displaced(position), 1.0);
    vViewPos = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const surfaceFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uProgress;
  uniform vec3 uAccent;
  uniform vec3 uLight; // point light, view space
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vec4 photo = texture2D(uMap, vUv);
    float l = dot(photo.rgb, vec3(0.299, 0.587, 0.114));
    vec3 n = normalize(vNormal);
    vec3 toLight = normalize(uLight - vViewPos);
    float diffuse = max(dot(n, toLight), 0.0);
    float spec = pow(max(dot(reflect(-toLight, n), normalize(-vViewPos)), 0.0), 24.0);
    float rim = pow(1.0 - max(dot(n, normalize(-vViewPos)), 0.0), 2.5);
    // Scan state: the photo's tones lit by the orbiting point light, in the accent colour.
    vec3 scan = uAccent * (0.03 + 0.08 * l + diffuse * (0.12 + 0.42 * l) + rim * 0.3) + vec3(spec * 0.25 + diffuse * l * 0.1);
    vec3 col = mix(scan, photo.rgb, uProgress);
    float alpha = photo.a * mix(0.85, 1.0, uProgress);
    gl_FragColor = vec4(col, alpha);
  }
`;

const gridVertex = /* glsl */ `
  ${relief}
  attribute float aMask;
  attribute float aLuma;
  varying float vMask;
  varying float vLuma;
  void main() {
    vMask = aMask;
    vLuma = aLuma;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced(position), 1.0);
  }
`;

const gridFragment = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uAccent;
  varying float vMask;
  varying float vLuma;
  void main() {
    float a = (1.0 - uProgress) * (0.05 + vMask * (0.32 + 0.5 * vLuma));
    gl_FragColor = vec4(uAccent, a);
  }
`;

const normalsVertex = /* glsl */ `
  ${relief}
  uniform float uLength;
  attribute vec3 aDir;
  attribute float aEnd;
  attribute float aKind;
  varying float vEnd;
  varying float vKind;
  void main() {
    vEnd = aEnd;
    vKind = aKind;
    float len = uLength * mix(1.0, 0.6, aKind);
    vec3 p = displaced(position) + aDir * aEnd * len * (1.0 - uProgress);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const normalsFragment = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uAccent;
  uniform vec3 uTangent;
  varying float vEnd;
  varying float vKind;
  void main() {
    vec3 col = mix(uAccent, uTangent, vKind);
    float a = (1.0 - uProgress) * mix(0.8, 0.12, vEnd) * mix(1.0, 0.7, vKind);
    gl_FragColor = vec4(col, a);
  }
`;

// ── Scene ─────────────────────────────────────────────────────────────

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const accent = new THREE.Color(SCAN_ACCENT);
const tangentColor = new THREE.Color("#7A8CFF"); // second helper colour, like the example's tangents
const FLOOR_Y = -1.3;

function Scan({ data, input, onReady }: { data: ScanData; input: React.RefObject<ScanInput>; onReady: () => void }) {
  const progress = useRef({ raw: 0, rx: 0, ry: 0 });
  const group = useRef<THREE.Group>(null);
  const surfaceMat = useRef<THREE.ShaderMaterial>(null);
  const gridMat = useRef<THREE.ShaderMaterial>(null);
  const normalsMat = useRef<THREE.ShaderMaterial>(null);
  const box = useRef<THREE.Box3Helper>(null);
  const floor = useRef<THREE.GridHelper>(null);
  const polar = useRef<THREE.PolarGridHelper>(null);
  const lamp = useRef<THREE.LineSegments>(null);
  const lampMat = useRef<THREE.LineBasicMaterial>(null);
  const lightWorld = useRef(new THREE.Vector3());

  const width = data.aspect * 2;
  const shared = useMemo(
    () => ({
      surface: {
        uProgress: { value: 0 },
        uRelief: { value: RELIEF },
        uMap: { value: data.texture },
        uAccent: { value: accent },
        uLight: { value: new THREE.Vector3() },
      },
      grid: { uProgress: { value: 0 }, uRelief: { value: RELIEF }, uAccent: { value: accent } },
      normals: {
        uProgress: { value: 0 },
        uRelief: { value: RELIEF },
        uAccent: { value: accent },
        uTangent: { value: tangentColor },
        uLength: { value: NORMAL_LENGTH },
      },
    }),
    [data.texture],
  );
  // PointLightHelper-style wire diamond marking the orbiting light.
  const lampGeometry = useMemo(() => new THREE.WireframeGeometry(new THREE.OctahedronGeometry(0.07, 0)), []);
  const boxHelper = useMemo(() => {
    const helper = new THREE.Box3Helper(
      new THREE.Box3(new THREE.Vector3(-width / 2, -1, 0), new THREE.Vector3(width / 2, 1, data.maxHeight * RELIEF)),
      accent,
    );
    const m = helper.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.depthWrite = false;
    return helper;
  }, [width, data.maxHeight]);
  const gridHelper = useMemo(() => {
    const helper = new THREE.GridHelper(6, 24, accent, accent);
    const m = helper.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.depthWrite = false;
    return helper;
  }, []);
  const polarHelper = useMemo(() => {
    const helper = new THREE.PolarGridHelper(1.5, 12, 5, 64, accent, accent);
    const m = helper.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.depthWrite = false;
    return helper;
  }, []);

  useEffect(() => {
    onReady();
    return () => {
      boxHelper.dispose();
      gridHelper.dispose();
      polarHelper.dispose();
      lampGeometry.dispose();
    };
  }, [onReady, boxHelper, gridHelper, polarHelper, lampGeometry]);

  useFrame((state, delta) => {
    const c = input.current;
    const s = progress.current;
    if (!c) return;
    const dt = Math.min(delta, 0.05);

    // Morph timeline: moves at constant speed towards the target, then eased.
    const step = dt / MORPH_SECONDS;
    s.raw = c.target > s.raw ? Math.min(c.target, s.raw + step) : Math.max(c.target, s.raw - step);
    const p = easeInOut(s.raw);

    for (const m of [surfaceMat.current, gridMat.current, normalsMat.current]) if (m) m.uniforms.uProgress.value = p;
    if (box.current) {
      box.current.box.max.z = data.maxHeight * RELIEF * (1 - p);
      (box.current.material as THREE.LineBasicMaterial).opacity = 0.55 * (1 - p);
      box.current.visible = p < 0.999;
    }
    if (floor.current) (floor.current.material as THREE.LineBasicMaterial).opacity = 0.1 * (1 - p);
    if (polar.current) (polar.current.material as THREE.LineBasicMaterial).opacity = 0.3 * (1 - p);

    // Slow orbit (like the example's turning camera) + cursor parallax,
    // settling face-on as the photo appears.
    const t = state.clock.elapsedTime;
    const idleY = Math.sin(t * 0.22) * 0.5 - 0.08 + c.pointer.x * 0.25;
    const idleX = 0.16 + Math.sin(t * 0.3) * 0.05 + c.pointer.y * 0.14;
    s.ry = THREE.MathUtils.damp(s.ry, THREE.MathUtils.lerp(idleY, c.pointer.x * 0.07, p), 4, dt);
    s.rx = THREE.MathUtils.damp(s.rx, THREE.MathUtils.lerp(idleX, c.pointer.y * 0.05, p), 4, dt);
    if (group.current) group.current.rotation.set(s.rx, s.ry, 0);

    // Camera: pulled back and above in scan mode, framing the photo face-on in photo mode.
    const cam = state.camera as THREE.PerspectiveCamera;
    const frameAspect = state.size.width / Math.max(state.size.height, 1);
    const fitH = frameAspect < data.aspect ? 2 : (2 * data.aspect) / frameAspect;
    const photoZ = fitH / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.position.set(0, THREE.MathUtils.lerp(0.55, 0, p), THREE.MathUtils.lerp(photoZ * 1.42, photoZ, p));
    cam.lookAt(0, THREE.MathUtils.lerp(-0.12, 0, p), 0);
    cam.updateMatrixWorld();

    // Point light orbiting in front of the bust (drives the scan shading).
    const L = lightWorld.current.set(Math.sin(t * 0.6) * 1.7, 0.5 + Math.sin(t * 0.45) * 0.25, 1.3 + Math.cos(t * 0.6) * 0.7);
    if (surfaceMat.current) (surfaceMat.current.uniforms.uLight.value as THREE.Vector3).copy(L).applyMatrix4(cam.matrixWorldInverse);
    if (lamp.current) {
      lamp.current.position.copy(L);
      lamp.current.rotation.y = t;
      lamp.current.visible = p < 0.999;
    }
    if (lampMat.current) lampMat.current.opacity = 0.9 * (1 - p);
  });

  return (
    <>
      <group ref={group}>
        <mesh geometry={data.surface}>
          <shaderMaterial
            ref={surfaceMat}
            vertexShader={surfaceVertex}
            fragmentShader={surfaceFragment}
            uniforms={shared.surface}
            transparent
            polygonOffset
            polygonOffsetFactor={1}
            polygonOffsetUnits={1}
          />
        </mesh>
        <lineSegments geometry={data.grid}>
          <shaderMaterial
            ref={gridMat}
            vertexShader={gridVertex}
            fragmentShader={gridFragment}
            uniforms={shared.grid}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </lineSegments>
        <lineSegments geometry={data.normals}>
          <shaderMaterial
            ref={normalsMat}
            vertexShader={normalsVertex}
            fragmentShader={normalsFragment}
            uniforms={shared.normals}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </lineSegments>
        <primitive ref={box} object={boxHelper} />
      </group>
      <primitive ref={floor} object={gridHelper} position={[0, FLOOR_Y - 0.002, 0]} />
      <primitive ref={polar} object={polarHelper} position={[0, FLOOR_Y, 0]} />
      <lineSegments ref={lamp} geometry={lampGeometry}>
        <lineBasicMaterial ref={lampMat} color="#ffffff" transparent depthWrite={false} />
      </lineSegments>
    </>
  );
}

export default function ScanPortraitScene({ photoUrl, depthUrl, input, active, onReady, onError }: Props) {
  const data = useScanData(photoUrl, depthUrl, onError);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 2]}
      resize={{ offsetSize: true }}
      camera={{ fov: 30, near: 0.1, far: 30, position: [0, 0, 6] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
      }}
    >
      {data && <Scan data={data} input={input} onReady={onReady} />}
    </Canvas>
  );
}
