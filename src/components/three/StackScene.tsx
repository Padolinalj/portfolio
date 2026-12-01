"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Edges, Environment, Lightformer, MeshTransmissionMaterial, RoundedBox, useFBO } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { hero } from "@/data/content";

export type StackSceneProps = {
  /** 0 → 1 scroll progress through the hero, written by the Hero section. */
  progress: React.RefObject<number>;
  /** Lighter scene for phones / small tablets. */
  lite: boolean;
  /** prefers-reduced-motion: keep a calm idle animation (slow spin + float) but skip the scroll explode. */
  still: boolean;
  /** False when the hero is off-screen → rendering pauses. */
  active: boolean;
  dark: boolean;
  /** Called once the WebGL context exists. */
  onReady?: () => void;
};

const SLAB = { w: 3.2, h: 0.3, d: 2.2 };
const GAP = 1.05;
const COBALT = new THREE.Color("#2f5bff");
const TANGERINE = new THREE.Color("#ff7a1a");

/* ───────── Canvas-generated textures (no network requests) ───────── */

function makeLabelTexture(text: string, index: number, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const draw = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim() || "monospace";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.font = `500 120px ${mono}, monospace`;
    ctx.textBaseline = "middle";
    ctx.fillText(text, 24, 110);
    ctx.globalAlpha = 0.6;
    ctx.font = `400 44px ${mono}, monospace`;
    ctx.fillText(`L${index} · LAYER ${String(index).padStart(2, "0")}`, 28, 212);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw).catch(() => {});
  return tex;
}

function makeDotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(47,91,255,0.85)");
    g.addColorStop(0.45, "rgba(47,91,255,0.25)");
    g.addColorStop(0.7, "rgba(255,122,26,0.12)");
    g.addColorStop(1, "rgba(255,122,26,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ───────── Pieces ───────── */

type SlabProps = {
  label: string;
  index: number;
  lite: boolean;
  dark: boolean;
  tint: THREE.Color;
  /** Shared refraction buffer (desktop) — what the glass "sees" behind it. */
  buffer: THREE.Texture;
  slabRef: (el: THREE.Group | null) => void;
  glassRef: (el: THREE.Mesh | null) => void;
};

function Slab({ label, index, lite, dark, tint, buffer, slabRef, glassRef }: SlabProps) {
  const ink = dark ? "#f4f2ee" : "#0e1116";
  const texture = useMemo(() => makeLabelTexture(label, index, ink), [label, index, ink]);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group ref={slabRef}>
      <RoundedBox ref={glassRef} args={[SLAB.w, SLAB.h, SLAB.d]} radius={0.12} smoothness={4}>
        {lite ? (
          <meshPhysicalMaterial
            color={tint}
            roughness={0.12}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.1}
            transparent
            opacity={dark ? 0.32 : 0.42}
            envMapIntensity={1.4}
          />
        ) : (
          <MeshTransmissionMaterial
            buffer={buffer}
            samples={4}
            thickness={0.6}
            roughness={0.08}
            ior={1.35}
            chromaticAberration={0.06}
            anisotropy={0.2}
            distortion={0.15}
            distortionScale={0.4}
            temporalDistortion={0.05}
            color={tint}
            attenuationColor={tint}
            attenuationDistance={2.5}
            envMapIntensity={1.2}
          />
        )}
        <Edges threshold={20} color={dark ? "#8aa5ff" : "#2f5bff"} />
      </RoundedBox>
      {/* Inner glowing core: the "data" inside each layer */}
      <mesh scale={[SLAB.w * 0.78, 0.02, SLAB.d * 0.72]}>
        <boxGeometry />
        <meshBasicMaterial color={index === 2 ? TANGERINE : COBALT} transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {/* Label printed on the top face */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.25, SLAB.h / 2 + 0.003, 0.55]}>
        <planeGeometry args={[2.4, 0.6]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Small seeded PRNG (mulberry32) so the particle field is deterministic. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildParticles(count: number) {
  const rand = seeded(42);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * SLAB.w * 0.85;
    positions[i * 3 + 1] = (rand() - 0.5) * 4;
    positions[i * 3 + 2] = (rand() - 0.5) * SLAB.d * 0.85;
    const c = rand() > 0.82 ? TANGERINE : COBALT;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    speeds[i] = 0.25 + rand() * 0.6;
  }
  return { positions, colors, speeds };
}

function DataParticles({ count, dark, progress }: { count: number; dark: boolean; progress: React.RefObject<number> }) {
  const points = useRef<THREE.Points>(null);
  const sprite = useMemo(() => makeDotTexture(), []);
  const { positions, colors, speeds } = useMemo(() => buildParticles(count), [count]);

  useEffect(() => () => sprite.dispose(), [sprite]);

  useFrame((_, delta) => {
    const geo = points.current?.geometry;
    if (!geo) return;
    const arr = geo.attributes.position.array as Float32Array;
    const span = 2 + (progress.current ?? 0) * 2.6;
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < count; i++) {
      const y = i * 3 + 1;
      arr[y] += speeds[i] * dt;
      if (arr[y] > span) arr[y] = -span;
    }
    geo.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.07}
        map={sprite}
        vertexColors
        transparent
        depthWrite={false}
        sizeAttenuation
        blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
      />
    </points>
  );
}

/** Thin vertical rails at the corners, stretching as the stack explodes — the "engineering diagram" look. */
function Rails({ dark, railRefs }: { dark: boolean; railRefs: React.RefObject<(THREE.Mesh | null)[]> }) {
  const corners: [number, number][] = [
    [-SLAB.w / 2 + 0.12, -SLAB.d / 2 + 0.12],
    [SLAB.w / 2 - 0.12, -SLAB.d / 2 + 0.12],
    [-SLAB.w / 2 + 0.12, SLAB.d / 2 - 0.12],
    [SLAB.w / 2 - 0.12, SLAB.d / 2 - 0.12],
  ];
  return (
    <>
      {corners.map(([x, z], i) => (
        <mesh
          key={i}
          position={[x, 0, z]}
          ref={(el) => {
            railRefs.current[i] = el;
          }}
        >
          <boxGeometry args={[0.008, 1, 0.008]} />
          <meshBasicMaterial color={dark ? "#f4f2ee" : "#0e1116"} transparent opacity={0.35} />
        </mesh>
      ))}
    </>
  );
}

function Stack({ progress, lite, still, dark }: Omit<StackSceneProps, "active" | "onReady">) {
  const root = useRef<THREE.Group>(null);
  const slabs = useRef<(THREE.Group | null)[]>([]);
  const rails = useRef<(THREE.Mesh | null)[]>([]);
  const glow = useMemo(() => makeGlowTexture(), []);
  const tint = useMemo(() => new THREE.Color(dark ? "#cfd9ff" : "#ffffff"), [dark]);
  const backdrop = useMemo(() => new THREE.Color(dark ? "#0e1116" : "#f4f2ee"), [dark]);
  const glass = useRef<(THREE.Mesh | null)[]>([]);
  const fbo = useFBO(512, 512);
  const pointer = useRef({ x: 0, y: 0 });
  const smooth = useRef({ p: 0, rx: 0, ry: 0, spin: 0 });
  const invalidate = useThree((st) => st.invalidate);

  useEffect(() => () => glow.dispose(), [glow]);

  // Track the mouse on the whole window (the canvas sits behind the hero text).
  useEffect(() => {
    if (lite) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [lite]);

  // Re-render immediately when the theme changes.
  useEffect(() => {
    invalidate();
  }, [dark, invalidate]);

  // Layer order bottom → top: DATABASE, API, APP
  const layers = hero.layers;

  useFrame((state, delta) => {
    const s = smooth.current;
    const dt = Math.min(delta, 0.05);
    const target = still ? 0 : (progress.current ?? 0);
    s.p = THREE.MathUtils.damp(s.p, target, 5, dt);
    s.rx = THREE.MathUtils.damp(s.rx, -pointer.current.y * 0.18, 3, dt);
    s.ry = THREE.MathUtils.damp(s.ry, pointer.current.x * 0.35, 3, dt);
    if (lite || still) s.spin += dt * (still ? 0.12 : 0.18);

    const p = s.p;
    const t = state.clock.elapsedTime;
    const g = root.current;
    if (g) {
      g.rotation.x = 0.42 + s.rx + p * 0.35;
      g.rotation.y = -0.62 + s.ry + s.spin + p * 0.9;
      g.position.y = Math.sin(t * 0.8) * 0.06;
    }

    // Explode: layers separate and twist apart.
    const spread = GAP * (1 + p * 1.9);
    slabs.current.forEach((slab, i) => {
      if (!slab) return;
      const offset = i - 1;
      slab.position.y = offset * spread + Math.sin(t * 1.1 + i) * 0.035;
      slab.rotation.y = offset * p * 0.55;
      slab.rotation.z = offset * p * 0.08;
      slab.position.x = offset * p * 0.35;
    });
    rails.current.forEach((rail) => {
      if (rail) rail.scale.y = spread * 2 + 0.6;
    });

    // Camera flies down through the stack into the next section.
    state.camera.position.z = 9.5 - p * 10.5;
    state.camera.position.y = 0.3 - p * 1.2;
    state.camera.lookAt(0, -p * 1.5, 0);

    // Desktop glass: render the scene behind the slabs once, on the page colour,
    // and share it as the refraction buffer for all three slabs.
    if (!lite) {
      glass.current.forEach((m) => m && (m.visible = false));
      const prevBackground = state.scene.background;
      state.scene.background = backdrop;
      state.gl.setRenderTarget(fbo);
      state.gl.render(state.scene, state.camera);
      state.gl.setRenderTarget(null);
      state.scene.background = prevBackground;
      glass.current.forEach((m) => m && (m.visible = true));
    }
  });

  return (
    <>
      <mesh position={[0, 0, -3]} scale={9}>
        <planeGeometry />
        <meshBasicMaterial map={glow} transparent depthWrite={false} opacity={dark ? 0.9 : 0.55} toneMapped={false} />
      </mesh>
      <group ref={root}>
        {layers.map((label, i) => (
          <Slab
            key={label}
            label={label}
            index={i + 1}
            lite={lite}
            dark={dark}
            tint={tint}
            buffer={fbo.texture}
            slabRef={(el) => {
              slabs.current[i] = el;
            }}
            glassRef={(el) => {
              glass.current[i] = el;
            }}
          />
        ))}
        <Rails dark={dark} railRefs={rails} />
        <DataParticles count={lite ? 110 : 320} dark={dark} progress={progress} />
      </group>
    </>
  );
}

export default function StackScene({ progress, lite, still, active, dark, onReady }: StackSceneProps) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0.3, 9.5], fov: 32, near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
      onCreated={({ gl }) => {
        // Skip shader-log checks in production: faster compiles, and no noisy driver notes in the console.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        onReady?.();
      }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 5]} intensity={1.4} />
      <Environment resolution={lite ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 4]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#2f5bff" position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ff7a1a" position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} />
        <Lightformer form="ring" intensity={2} position={[0, 0, -6]} scale={4} />
      </Environment>
      <Stack progress={progress} lite={lite} still={still} dark={dark} />
    </Canvas>
  );
}
