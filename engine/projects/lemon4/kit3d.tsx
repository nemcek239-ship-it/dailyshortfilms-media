import { NOINK } from "../../videos/bridge/ink";
// kit3d: a small toon-3D toolkit for 9:16 stick-figure shorts in Remotion + React Three Fiber.
// Look rules from the toon-3d-shorts / cartoon-3d-short / threejs-cinematic-look skills:
//  - soft 4-step toon ramp (no hard posterised bands), coloured ink, never pure-white skin (≤ 0.95),
//  - characters: inverted-hull ink heavier than set ink, real 3D meshes lit by the scene,
//  - camera: "beats" (a new framing every ~0.9 s via push/orbit/crane/whip), smootherstep moves,
//    never still (drift between beats), look point in front of the lens, fov 40–80°,
//  - every frame a pure function of the frame number (no Math.random/Date/useFrame deltas).
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";

// ---------- deterministic helpers ----------
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smoother = (t: number) => { const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
/** blink 0..1 (1 = closed) every ~3.9 s, 4 frames, ~18 % doubles, none in a framing's first 0.6 s */
export const blink = (f: number, seed: number) => {
  const period = 117 + Math.floor(hash("bp" + seed) * 40), ph = Math.floor(hash("bo" + seed) * period);
  const t = (f + ph) % period;
  const one = t < 4 ? Math.sin((t / 4) * Math.PI) : 0;
  const dbl = hash("bd" + seed + Math.floor((f + ph) / period)) < 0.18 && t >= 7 && t < 11 ? Math.sin(((t - 7) / 4) * Math.PI) : 0;
  return Math.max(one, dbl);
};

// ---------- materials ----------
let RAMP: THREE.DataTexture | null = null;
/** soft 4-step toon ramp, linear filtered so the terminator stays smooth */
export const toonRamp = () => {
  if (RAMP) return RAMP;
  const d = new Uint8Array([70, 140, 205, 255]);
  RAMP = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat);
  RAMP.minFilter = THREE.LinearFilter; RAMP.magFilter = THREE.LinearFilter; RAMP.generateMipmaps = false; RAMP.needsUpdate = true;
  return RAMP;
};
const MATS = new Map<string, THREE.Material>();
const cached = <T extends THREE.Material>(key: string, make: () => T): T => {
  if (!MATS.has(key)) { if (MATS.size > 400) MATS.clear(); MATS.set(key, make()); }
  return MATS.get(key) as T;
};
export const toon = (color: string, emissive = "#000000", ei = 0) =>
  cached(`t${color}${emissive}${ei}`, () => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), emissive, emissiveIntensity: ei }));
/** inverted-hull ink: back faces pushed out along normals (world-ish units) */
export const ink = (color: string, thickness: number) =>
  cached(`i${color}${thickness}`, () => new THREE.ShaderMaterial({
    uniforms: { thickness: { value: thickness }, color: { value: new THREE.Color(color) } },
    vertexShader: `uniform float thickness; void main(){ vec3 p = position + normalize(normal) * thickness; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 color; void main(){ gl_FragColor = vec4(color, 1.0); }`,
    side: THREE.BackSide,
  }));
export const INK_SET = "#120f1e", INK_CHAR = "#1b1a2a";

/** a mesh with toon shading + inverted-hull outline */
export const Inked: React.FC<{ geo: THREE.BufferGeometry; color: string; t?: number; inkColor?: string; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] | number; emissive?: string; ei?: number; shadow?: boolean }> =
  ({ geo, color, t = 0.012, inkColor = INK_SET, position, rotation, scale, emissive, ei, shadow = true }) => {
    // the hull is pushed out in object space, so divide by the object's scale to keep a world-space line width
    const sc = scale === undefined ? 1 : typeof scale === "number" ? scale : Math.min(scale[0], scale[1], scale[2]);
    const tw = Math.round((t / Math.max(0.01, sc)) * 1000) / 1000;
    return (
      <group position={position} rotation={rotation} scale={scale as any}>
        <mesh geometry={geo} material={toon(color, emissive, ei)} castShadow={shadow} receiveShadow />
        {t > 0 && <mesh geometry={geo} material={ink(inkColor, tw)} />}
      </group>
    );
  };

// shared geometries (bounded, created once)
export const G = {
  sphere: new THREE.SphereGeometry(1, 40, 28),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 28),
};
const CAPS = new Map<string, THREE.BufferGeometry>();
export const capsule = (r: number, l: number) => { const k = `${r}_${l}`; if (!CAPS.has(k)) CAPS.set(k, new THREE.CapsuleGeometry(r, l, 8, 20)); return CAPS.get(k)!; };

// ---------- painted text on props (unlit, so it stays readable in any light) ----------
const TEX = new Map<string, THREE.CanvasTexture>();
export const textTexture = (text: string, opts: { w?: number; h?: number; bg?: string; fg?: string; font?: string } = {}) => {
  const { w = 512, h = 192, bg = "#0b0a10", fg = "#ff5a4a", font = "800 120px InterLocal, sans-serif" } = opts;
  const key = [text, w, h, bg, fg, font].join("|");
  if (!TEX.has(key)) {
    if (TEX.size > 200) TEX.clear();
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d")!; if (bg !== "none") { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 6);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX.set(key, t);
  }
  return TEX.get(key)!;
};
export const Painted: React.FC<{ text: string; w: number; h: number; position: [number, number, number]; rotation?: [number, number, number]; bg?: string; fg?: string; font?: string; glow?: number }> = ({ text, w, h, position, rotation, bg, fg, font, glow = 1 }) => {
  const tex = textTexture(text, { bg, fg, font, w: Math.round(512 * (w / h) * 0.375 * 2), h: 384 });
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} toneMapped={false} transparent={bg === "none"} depthWrite={bg !== "none"} color={new THREE.Color(glow, glow, glow)} />
    </mesh>
  );
};

// ---------- soft "cozy 3D cartoon" look (v2) ----------
// Soft PBR shading (MeshStandard, rough), warm practicals + cool fill, rich set dressing, thin dark ink on characters only.
export const soft = (color: string, rough = 0.85, map?: THREE.Texture | null, emissive = "#000000", ei = 0) =>
  cached(`s${color}${rough}${map ? map.uuid : ""}${emissive}${ei}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, map: map ?? null, emissive, emissiveIntensity: ei }));
const CANV = new Map<string, THREE.CanvasTexture>();
/** cached canvas texture painted by `draw` (deterministic) */
export const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) => {
  if (!CANV.has(key)) {
    if (CANV.size > 120) CANV.clear();
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    CANV.set(key, t);
  }
  return CANV.get(key)!;
};
export const plaid = (base: string, line: string, dark: string) => canvasTex(`plaid${base}${line}${dark}`, 256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.55; g.fillStyle = dark; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 8, 0, 22, h); g.fillRect(0, i * 64 + 8, w, 22); }
  g.globalAlpha = 0.6; g.fillStyle = line; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 40, 0, 4, h); g.fillRect(0, i * 64 + 40, w, 4); }
  g.globalAlpha = 1;
}, [2, 2]);
export const strands = (hair: string) => canvasTex(`hair${hair}`, 256, 256, (g, w, h) => {
  g.fillStyle = hair; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.strokeStyle = i % 3 ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.10)"; g.lineWidth = 2 + (i % 4); const x = (i * 37) % w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke(); }
});
export const planks = (a: string, b: string) => canvasTex(`plank${a}${b}`, 512, 512, (g, w, h) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(0, i * 64, w, 64); g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, i * 64, w, 3); g.fillRect(((i * 173) % w), i * 64, 3, 64); }
  for (let i = 0; i < 120; i++) { g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect((i * 97) % w, (i * 53) % h, 40 + (i % 5) * 12, 2); }
}, [3, 3]);
export const stripes = (a: string, b: string) => canvasTex(`str${a}${b}`, 256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(0, i * 32, w, 32); } });
const GLOW = () => canvasTex("glow", 128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, "rgba(255,235,190,1)"); r.addColorStop(0.25, "rgba(255,200,120,0.45)"); r.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
/** additive glow sprite around a light (fake bloom; deterministic, cheap) */
export const Glow: React.FC<{ position: [number, number, number]; size?: number; color?: string; opacity?: number }> = ({ position, size = 0.4, color = "#ffd9a0", opacity = 0.9 }) => (
  <sprite position={position} scale={[size, size, size]} layers={NOINK}>
    <spriteMaterial map={GLOW()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
  </sprite>
);
/** a mesh with soft shading (+ optional thin ink) */
export const Soft: React.FC<{ geo: THREE.BufferGeometry; color: string; map?: THREE.Texture | null; rough?: number; emissive?: string; ei?: number; t?: number; inkColor?: string; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] | number; shadow?: boolean }> =
  ({ geo, color, map, rough = 0.85, emissive, ei, t = 0, inkColor = "#24161a", position, rotation, scale, shadow = true }) => {
    const sc = scale === undefined ? 1 : typeof scale === "number" ? scale : Math.min(scale[0], scale[1], scale[2]);
    return (
      <group position={position} rotation={rotation} scale={scale as any}>
        <mesh geometry={geo} material={soft(color, rough, map, emissive, ei)} castShadow={shadow} receiveShadow />
        {t > 0 && <mesh geometry={geo} material={ink(inkColor, Math.round((t / Math.max(0.01, sc)) * 1000) / 1000)} />}
      </group>
    );
  };

// ---------- characters v2: big round head, hair cap with strands, thick brows, stick limbs, big round hands ----------
export type Mood = "neutral" | "happy" | "worried" | "surprised" | "scared" | "sly" | "determined" | "sleepy";
export type CharProps = {
  position: [number, number, number]; yaw?: number; coat: string; coatLine?: string; coatDark?: string; pants?: string; hair?: "cap" | "tuft" | "bun" | "none"; hairColor?: string;
  mood?: Mood; blinkT?: number; look?: [number, number]; headTurn?: number; headTilt?: number;
  armL?: number; armR?: number; elbowL?: number; elbowR?: number; walk?: number; bob?: number; scale?: number; sweat?: number; glasses?: boolean; skin?: string;
};
const LIMB = "#1d1a22";
const BROW: Record<Mood, [number, number]> = { neutral: [0, 0.05], happy: [0.02, 0.12], worried: [0.03, -0.42], surprised: [0.06, 0.08], scared: [0.05, -0.48], sly: [-0.01, 0.32], determined: [-0.02, 0.42], sleepy: [-0.02, 0.0] };
const HAIRCAP = new THREE.SphereGeometry(1, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.47);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
/** a straight stick limb from a to b (local coords) */
const Stick: React.FC<{ a: [number, number, number]; b: [number, number, number]; r: number }> = ({ a, b, r }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh geometry={CYL} material={soft(LIMB, 0.7)} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q} scale={[r, len, r]} castShadow />;
};
export const Character: React.FC<CharProps> = (p) => {
  const { coat, coatLine = "#f2d27a", coatDark = "#0d3b3a", pants = "#2b3047", hair = "cap", hairColor = "#6b4a32", mood = "neutral", blinkT = 0, look = [0, 0], headTurn = 0, headTilt = 0,
    armL = 8, armR = 8, elbowL = 0, elbowR = 0, walk = 0, bob = 0, scale = 1, sweat = 0, glasses = false, skin = "#f4c9a8" } = p;
  const deg = Math.PI / 180;
  const legSwing = Math.sin(walk) * 0.45, step = Math.abs(Math.sin(walk)) * 0.03;
  const lid = mood === "sleepy" ? 0.35 : mood === "sly" || mood === "determined" ? 0.6 : mood === "surprised" || mood === "scared" ? 1.25 : 1;
  const eyeOpen = Math.max(0.08, 1 - blinkT) * lid;
  const [browY, browRot] = BROW[mood];
  // arm: shoulder → elbow → hand, angles in degrees (forward raise a, elbow bend e)
  const arm = (side: 1 | -1, a: number, e: number) => {
    const sh: [number, number, number] = [side * 0.17, 0.98, 0];
    const up = 0.24, lo = 0.24, ar = a * deg, er = (a + e) * deg, splay = 0.22;
    const el: [number, number, number] = [sh[0] + side * Math.sin(splay) * up * Math.cos(ar), sh[1] - Math.cos(ar) * up, sh[2] + Math.sin(ar) * up];
    const hd: [number, number, number] = [el[0] + side * 0.03, el[1] - Math.cos(er) * lo, el[2] + Math.sin(er) * lo];
    return (
      <group key={side}>
        <Stick a={sh} b={el} r={0.016} /><Stick a={el} b={hd} r={0.016} />
        <Soft geo={G.sphere} color={skin} rough={0.6} position={hd} scale={0.072} t={0.008} />
      </group>
    );
  };
  return (
    <group position={p.position} rotation={[0, p.yaw ?? 0, 0]} scale={scale}>
      <group position={[0, step + bob, 0]}>
        {/* stick legs + rounded shoes */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.07, 0.55, 0]} rotation={[s * legSwing, 0, 0]}>
            <Stick a={[0, 0, 0]} b={[0, -0.5, 0]} r={0.02} />
            <Soft geo={G.sphere} color="#2a2630" rough={0.5} position={[0, -0.52, 0.04]} scale={[0.065, 0.045, 0.1]} t={0.006} />
          </group>
        ))}
        {/* hoodie torso with plaid + strings */}
        <Soft geo={capsule(0.17, 0.26)} color="#ffffff" map={plaid(coat, coatLine, coatDark)} rough={0.95} position={[0, 0.8, 0]} scale={[1, 1, 0.8]} t={0.01} />
        {[-1, 1].map((s) => <mesh key={s} geometry={CYL} material={soft("#f3efe8", 0.6)} position={[s * 0.04, 0.9, 0.14]} scale={[0.008, 0.16, 0.008]} />)}
        {arm(-1, armL, elbowL)}{arm(1, armR, elbowR)}
        {/* head */}
        <group position={[0, 1.33, 0]} rotation={[headTilt * deg * 0.3, headTurn * deg, headTilt * deg]}>
          <Soft geo={G.sphere} color={skin} rough={0.55} scale={[0.33, 0.31, 0.3]} t={0.009} />
          {hair === "cap" && <group>
            <mesh geometry={HAIRCAP} material={soft("#ffffff", 0.9, strands(hairColor))} rotation={[-0.38, 0, 0]} scale={[0.345, 0.33, 0.32]} castShadow />
            {/* bangs: a few rounded locks over the forehead */}
            {[-0.16, -0.08, 0, 0.08, 0.16].map((x, i) => <mesh key={i} geometry={G.sphere} material={soft(hairColor, 0.9)} position={[x, 0.24 - Math.abs(x) * 0.25, 0.18 - Math.abs(x) * 0.35]} rotation={[0.6, 0, x * 2]} scale={[0.055, 0.06, 0.035]} />)}
          </group>}
          {hair === "tuft" && <Soft geo={G.sphere} color={hairColor} position={[0.02, 0.32, 0.02]} rotation={[0, 0, -0.5]} scale={[0.05, 0.09, 0.05]} t={0.006} />}
          {hair === "bun" && <Soft geo={G.sphere} color={hairColor} position={[0, 0.27, -0.14]} scale={0.11} t={0.006} />}
          {/* eyes: flat dark ovals (lidded by mood) */}
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.105 + look[0] * 0.003, 0.0 - look[1] * 0.002, 0.284]}>
              <mesh geometry={G.sphere} material={soft("#141118", 0.4)} scale={[0.044, 0.064 * eyeOpen, 0.02]} />
              {eyeOpen > 0.5 && <mesh geometry={G.sphere} position={[0.013, 0.021, 0.016]} scale={0.0095}><meshBasicMaterial color="#ffffff" /></mesh>}
              {/* thick brow */}
              <mesh geometry={capsule(0.02, 0.07)} material={soft("#141118", 0.6)} position={[s * 0.005, 0.1 + browY, 0.012]} rotation={[0, 0, Math.PI / 2 + s * browRot]} scale={[1.15, 1.25, 1]} />
            </group>
          ))}
          {glasses && [-1, 1].map((s) => <mesh key={s} position={[s * 0.1, 0.03, 0.295]}><torusGeometry args={[0.055, 0.008, 8, 24]} /><meshBasicMaterial color={LIMB} /></mesh>)}
          {/* mouth */}
          {(mood === "surprised" || mood === "scared")
            ? <mesh geometry={G.sphere} material={soft("#3a1620", 0.5)} position={[0, -0.12, 0.282]} scale={[0.035, mood === "scared" ? 0.05 : 0.04, 0.014]} />
            : (mood === "neutral" || mood === "determined" || mood === "sleepy")
              ? <mesh geometry={capsule(0.012, 0.06)} material={soft("#141118", 0.6)} position={[0.01, -0.13, 0.279]} rotation={[0, 0, Math.PI / 2 - 0.12]} />
              : <mesh position={[0, mood === "worried" ? -0.135 : -0.1, mood === "worried" ? 0.279 : 0.287]} rotation={[0, 0, mood === "worried" ? 0 : Math.PI]}>
                  <torusGeometry args={[0.045, 0.012, 8, 24, Math.PI]} /><meshBasicMaterial color="#141118" />
                </mesh>}
          {sweat > 0 && <mesh geometry={G.sphere} position={[0.24, 0.08 - (sweat % 1) * 0.05, 0.18]} scale={[0.022, 0.032, 0.022]} material={soft("#9fd8ff", 0.2)} />}
        </group>
      </group>
    </group>
  );
};

// ---------- props for set dressing (no ink on sets; soft shading) ----------
export const Shelf: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; w?: number; h?: number; color?: string; seed?: string }> = ({ position, rotation, w = 1.2, h = 1.6, color = "#e8e1d4", seed = "sh" }) => {
  const rows = Math.max(2, Math.round(h / 0.45));
  const bookCols = ["#b5543c", "#3d6f8f", "#d9a441", "#5e8c5a", "#7a4f8c", "#c9c2b0", "#2f4a5e"];
  return (
    <group position={position} rotation={rotation}>
      <Soft geo={G.box} color={color} position={[0, h / 2, -0.17]} scale={[w, h, 0.02]} />
      {[-1, 1].map((s) => <Soft key={s} geo={G.box} color={color} position={[s * w / 2, h / 2, 0]} scale={[0.04, h, 0.36]} />)}
      {Array.from({ length: rows + 1 }, (_, r) => <Soft key={r} geo={G.box} color={color} position={[0, (r * h) / rows, 0]} scale={[w, 0.035, 0.36]} />)}
      {Array.from({ length: rows }, (_, r) => {
        let x = -w / 2 + 0.06; const items: React.ReactNode[] = [];
        for (let i = 0; i < 14 && x < w / 2 - 0.12; i++) {
          const k = hash(seed + r + "_" + i);
          if (k < 0.62) { const bw = 0.035 + k * 0.04, bh = 0.2 + hash(seed + "h" + r + i) * 0.14; items.push(<Soft key={i} geo={G.box} color={bookCols[Math.floor(k * 100) % bookCols.length]} position={[x + bw / 2, (r * h) / rows + 0.02 + bh / 2, 0.02]} rotation={[0, 0, k > 0.55 ? 0.25 : 0]} scale={[bw, bh, 0.24]} rough={0.9} />); x += bw + 0.006; }
          else if (k < 0.8) { items.push(<group key={i} position={[x + 0.07, (r * h) / rows + 0.02, 0]}><Soft geo={G.cyl} color="#c9734a" position={[0, 0.06, 0]} scale={[0.05, 0.12, 0.05]} /><Soft geo={G.sphere} color="#5f9a4e" position={[0, 0.17, 0]} scale={[0.08, 0.1, 0.08]} rough={0.95} /></group>); x += 0.16; }
          else { const c = ["#e86a5c", "#f2c14e", "#7fc6d6", "#a78bd8"][Math.floor(k * 40) % 4]; items.push(<group key={i} position={[x + 0.06, (r * h) / rows + 0.02, 0.02]}><Soft geo={G.cyl} color="#3a3540" position={[0, 0.01, 0]} scale={[0.045, 0.02, 0.045]} /><Soft geo={G.sphere} color={c} position={[0, 0.08, 0]} scale={[0.045, 0.06, 0.045]} rough={0.5} /><mesh geometry={G.sphere} material={soft("#141118", 0.4)} position={[-0.015, 0.09, 0.04]} scale={0.008} /><mesh geometry={G.sphere} material={soft("#141118", 0.4)} position={[0.015, 0.09, 0.04]} scale={0.008} /></group>); x += 0.14; }
        }
        return <group key={r}>{items}</group>;
      })}
    </group>
  );
};
export const StringLights: React.FC<{ from: [number, number, number]; to: [number, number, number]; n?: number; sag?: number; f?: number }> = ({ from, to, n = 14, sag = 0.25, f = 0 }) => {
  const pts = Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - Math.sin(t * Math.PI) * sag, lerp(from[2], to[2], t)] as [number, number, number]; });
  return (
    <group>
      {pts.slice(0, -1).map((p, i) => <Stick key={"w" + i} a={p} b={pts[i + 1]} r={0.004} />)}
      {pts.map((p, i) => { const tw = 0.85 + 0.15 * Math.sin(f * 0.05 + i * 1.7); return (
        <group key={i}>
          <mesh geometry={G.sphere} position={[p[0], p[1] - 0.03, p[2]]} scale={[0.022, 0.03, 0.022]}><meshBasicMaterial color={new THREE.Color(2.2 * tw, 1.75 * tw, 1.05 * tw)} toneMapped={false} /></mesh>
          <Glow position={[p[0], p[1] - 0.03, p[2] + 0.02]} size={0.22} opacity={0.75 * tw} />
        </group>); })}
    </group>
  );
};
export const Picture: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; w?: number; h?: number; seed?: string }> = ({ position, rotation, w = 0.45, h = 0.6, seed = "p" }) => {
  const tex = canvasTex("pic" + seed, 256, 320, (g, W, H) => {
    const k = hash(seed); const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, k > 0.5 ? "#f6b26b" : "#7fb2e5"); sky.addColorStop(1, k > 0.5 ? "#a0507a" : "#e8d9b0"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = k > 0.5 ? "#ffd86b" : "#ffffff"; g.beginPath(); g.arc(W * 0.6, H * 0.4, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = k > 0.5 ? "#3a2448" : "#4f7a52"; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.7); g.lineTo(W * 0.3, H * 0.55); g.lineTo(W * 0.6, H * 0.72); g.lineTo(W, H * 0.6); g.lineTo(W, H); g.fill();
  });
  return (
    <group position={position} rotation={rotation}>
      <Soft geo={G.box} color="#2b2420" scale={[w + 0.06, h + 0.06, 0.03]} />
      <mesh position={[0, 0, 0.017]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} roughness={0.7} /></mesh>
    </group>
  );
};
export const Plant: React.FC<{ position: [number, number, number]; s?: number }> = ({ position, s = 1 }) => (
  <group position={position} scale={s}>
    <Soft geo={G.cyl} color="#c46e45" position={[0, 0.15, 0]} scale={[0.14, 0.3, 0.14]} />
    {[[0, 0.5, 0, 0.2], [0.1, 0.42, 0.05, 0.14], [-0.1, 0.44, -0.03, 0.15], [0.02, 0.62, 0.02, 0.13]].map(([x, y, z, r], i) => <Soft key={i} geo={G.sphere} color={i % 2 ? "#4f8c45" : "#5fa352"} rough={0.95} position={[x, y, z]} scale={r} />)}
  </group>
);
export const Crate: React.FC<{ position: [number, number, number]; rotation?: [number, number, number]; s?: number; color?: string }> = ({ position, rotation, s = 0.4, color = "#b88a5a" }) => (
  <group position={position} rotation={rotation}>
    <Soft geo={G.box} color={color} scale={[s, s * 0.75, s]} />
    {[-1, 1].map((k) => <Soft key={k} geo={G.box} color="#8a6440" position={[0, k * s * 0.3, s / 2 + 0.005]} scale={[s * 1.01, s * 0.08, 0.01]} />)}
  </group>
);

// ---------- camera beats ----------
export type CamPose = { pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
export type CamKey = { f: number; dur?: number; pose: CamPose; ease?: "smooth" | "out" };
/** pose(t): fold every key that started; each move is a smootherstep from the previous pose; plus a slow drift push between beats */
export const camAt = (f: number, keys: CamKey[], drift = 0.03): CamPose => {
  let cur = keys[0].pose, lastEnd = keys[0].f;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i]; if (f < k.f) break;
    const d = k.dur ?? 19, t = k.ease === "out" ? 1 - Math.pow(1 - clamp01((f - k.f) / d), 3) : smoother((f - k.f) / d);
    cur = mixPose(cur, k.pose, t); lastEnd = k.f + d;
  }
  // drift: creep toward the look point (~3 %/s) + slow lateral arc
  const since = Math.max(0, f - lastEnd) / 30;
  const dir = [cur.look[0] - cur.pos[0], cur.look[1] - cur.pos[1], cur.look[2] - cur.pos[2]];
  const k = Math.min(0.25, since * drift);
  const arc = Math.sin(f * 0.02) * 0.03;
  return { ...cur, pos: [cur.pos[0] + dir[0] * k + arc, cur.pos[1] + dir[1] * k, cur.pos[2] + dir[2] * k] };
};
const mixPose = (a: CamPose, b: CamPose, t: number): CamPose => ({
  pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)],
  look: [lerp(a.look[0], b.look[0], t), lerp(a.look[1], b.look[1], t), lerp(a.look[2], b.look[2], t)],
  fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
});
/** impact shake: flips sign every frame, decays over ~7 frames */
export const kick = (f: number, at: number[], amp = 0.03) => at.reduce((s, a) => s + (f >= a && f < a + 8 ? amp * Math.pow(0.6, f - a) * (f % 2 ? 1 : -1) : 0), 0);

/** applies a pose to the default camera every frame */
export const CameraRig: React.FC<{ pose: CamPose; shake?: number }> = ({ pose, shake = 0 }) => {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    cam.position.set(pose.pos[0] + shake, pose.pos[1] + shake * 0.5, pose.pos[2]);
    cam.up.set(Math.sin((pose.roll ?? 0) * Math.PI / 180), Math.cos((pose.roll ?? 0) * Math.PI / 180), 0);
    cam.lookAt(pose.look[0], pose.look[1], pose.look[2]);
    cam.fov = pose.fov; cam.near = 0.05; cam.far = 200; cam.updateProjectionMatrix();
  });
  return null;
};

/** renderer setup: tone mapping, shadows (deterministic) */
export const RendererSetup: React.FC<{ exposure?: number }> = ({ exposure = 1.05 }) => {
  const gl = useThree((s) => s.gl);
  useMemo(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exposure;
    gl.shadowMap.autoUpdate = true;
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl, exposure]);
  return null;
};

// =====================================================================================================
// "Inked painted" look (owner's 2nd reference, 29.11): bold near-black outlines on EVERYTHING (sets + characters),
// hand-painted canvas textures (siding, brick, grass blades, leafy bushes), saturated colour, soft toon ramp.
// =====================================================================================================
export const toonMap = (color: string, map: THREE.Texture | null, emissive = "#000000", ei = 0) =>
  cached(`tm${color}${map ? map.uuid : ""}${emissive}${ei}`, () => new THREE.MeshToonMaterial({ color, map, gradientMap: toonRamp(), emissive, emissiveIntensity: ei }));
export const INK_BOLD = "#0b0a0c";
/** toon + painted map + bold ink */
/** the template's post ink pass (ink.ts) draws the world lines: the old inverted-hull ink is off */
const INK_HULL = false;
export const Ink: React.FC<{ geo: THREE.BufferGeometry; color?: string; map?: THREE.Texture | null; t?: number; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] | number; emissive?: string; ei?: number; shadow?: boolean }> =
  ({ geo, color = "#ffffff", map = null, t = 0.022, position, rotation, scale, emissive, ei, shadow = true }) => {
    const sc = scale === undefined ? 1 : typeof scale === "number" ? scale : Math.min(scale[0], scale[1], scale[2]);
    return (
      <group position={position} rotation={rotation} scale={scale as any}>
        <mesh geometry={geo} material={toonMap(color, map, emissive, ei)} castShadow={shadow} receiveShadow />
        {INK_HULL && t > 0 && <mesh geometry={geo} material={ink(INK_BOLD, Math.round((t / Math.max(0.01, sc)) * 1000) / 1000)} />}
      </group>
    );
  };
const rr = (s: string) => hash(s);
export const P = {
  siding: (c: string) => canvasTex("sid" + c, 512, 512, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const y = i * (h / 12); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, y + 4, w, 10); g.fillStyle = "rgba(10,10,30,0.55)"; g.fillRect(0, y + h / 12 - 5, w, 5); } for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect((i * 131) % w, (i * 71) % h, 60, 2); } }, [2, 2]),
  brick: (c: string) => canvasTex("brk" + c, 512, 512, (g, w, h) => { g.fillStyle = "#d9cbb4"; g.fillRect(0, 0, w, h); const bw = 64, bh = 28; for (let r = 0; r < h / bh; r++) for (let k = -1; k < w / bw + 1; k++) { const x = k * bw + (r % 2) * bw / 2, y = r * bh; const v = rr("b" + r + "_" + k); g.fillStyle = v > 0.66 ? c : v > 0.33 ? "#a8503a" : "#b85e44"; g.fillRect(x + 3, y + 3, bw - 6, bh - 6); g.strokeStyle = "rgba(20,10,10,0.6)"; g.lineWidth = 2.5; g.strokeRect(x + 3, y + 3, bw - 6, bh - 6); } }, [2, 2]),
  grass: () => canvasTex("grass", 512, 512, (g, w, h) => { g.fillStyle = "#3f9a3a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = rr("gx" + i) * w, y = rr("gy" + i) * h, l = 8 + rr("gl" + i) * 16; g.strokeStyle = i % 3 ? "#2f7a2c" : "#5fbf4c"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y - l / 2, x + (rr("gb" + i) - 0.5) * 8, y - l); g.stroke(); } for (let i = 0; i < 30; i++) { g.fillStyle = "#e07a3a"; g.beginPath(); g.ellipse(rr("lx" + i) * w, rr("ly" + i) * h, 6, 3, rr("lr" + i) * 3, 0, Math.PI * 2); g.fill(); } }, [4, 4]),
  leaves: () => canvasTex("leaf", 256, 256, (g, w, h) => { g.fillStyle = "#2f6a3a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = rr("vx" + i) * w, y = rr("vy" + i) * h; g.save(); g.translate(x, y); g.rotate(rr("vr" + i) * 6.28); g.fillStyle = i % 2 ? "#3f8a48" : "#4fa055"; g.beginPath(); g.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = "rgba(10,30,15,0.7)"; g.lineWidth = 1.5; g.stroke(); g.restore(); } for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? "#a9b8ff" : "#d6ddff"; g.beginPath(); g.arc(rr("fx" + i) * w, rr("fy" + i) * h, 4, 0, Math.PI * 2); g.fill(); } }, [2, 2]),
  pave: () => canvasTex("pave", 512, 512, (g, w, h) => { g.fillStyle = "#b9b4aa"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(30,25,20,0.55)"; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); } for (let i = 0; i < 200; i++) { g.fillStyle = "rgba(0,0,0,0.07)"; g.fillRect(rr("px" + i) * w, rr("py" + i) * h, 3, 3); } }, [3, 3]),
  tiles: (a: string, b: string) => canvasTex("til" + a + b, 256, 256, (g, w, h) => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = (r + c) % 2 ? a : b; g.fillRect(c * 32, r * 32, 32, 32); } g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } }, [3, 3]),
  lemon: () => canvasTex("lemon", 256, 256, (g, w, h) => { g.fillStyle = "#f6d23a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,0.18)" : "rgba(160,110,0,0.18)"; g.beginPath(); g.arc(rr("mx" + i) * w, rr("my" + i) * h, 2, 0, 6.3); g.fill(); } }),
  stars: () => canvasTex("nsky", 512, 1024, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0f1550"); gr.addColorStop(0.7, "#2a3a9a"); gr.addColorStop(1, "#5a6ad0"); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = "rgba(255,255,255," + (0.4 + rr("sa" + i) * 0.6) + ")"; g.beginPath(); g.arc(rr("sx" + i) * w, rr("sy" + i) * h * 0.7, 1 + rr("ss" + i) * 1.5, 0, 6.3); g.fill(); } }),
  day: () => canvasTex("dsky", 512, 1024, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#3e7fd2"); gr.addColorStop(1, "#b8d6f0"); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { const x = rr("cx" + i) * w, y = 120 + rr("cy" + i) * h * 0.4; g.fillStyle = "rgba(255,255,255,0.95)"; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 26 - 40, y + (k % 2) * 8, 34, 20, 0, 0, 6.3); g.fill(); } g.strokeStyle = "rgba(60,80,130,0.5)"; g.lineWidth = 2; } }),
};

// ---------- "bean" characters: big round head, bean body, stick legs + arms, googly eyes ----------
export type BeanMood = "neutral" | "smug" | "happy" | "shocked" | "confused" | "worried" | "sly";
export type BeanProps = {
  position: [number, number, number]; yaw?: number; body: string; skin?: string; hat?: string | null; glasses?: boolean; coat?: "hoodie" | "labcoat" | "uniform";
  mood?: BeanMood; blinkT?: number; look?: [number, number]; headTurn?: number; headTilt?: number;
  armL?: number; armR?: number; elbowL?: number; elbowR?: number; walk?: number; holdR?: React.ReactNode; faceR?: React.ReactNode; scale?: number; brow?: string;
};
const BEAN_EYE: Record<BeanMood, [number, number, number]> = { neutral: [1, 0, 0.05], smug: [0.55, 0.02, 0.35], happy: [0.8, 0.03, 0.1], shocked: [1.3, 0.06, -0.1], confused: [1.05, 0.04, -0.4], worried: [1, 0.05, -0.45], sly: [0.6, 0, 0.4] };
export const Bean: React.FC<BeanProps> = (p) => {
  const { body, skin = "#f0c49c", hat = null, glasses = false, coat = "hoodie", mood = "neutral", blinkT = 0, look = [0, 0], headTurn = 0, headTilt = 0,
    armL = 10, armR = 10, elbowL = 0, elbowR = 0, walk = 0, holdR, faceR, scale = 1, brow = "#14111a" } = p;
  const d = Math.PI / 180, legSwing = Math.sin(walk) * 0.5, lift = Math.abs(Math.sin(walk)) * 0.04;
  const [lid, browY, browRot] = BEAN_EYE[mood];
  const open = Math.max(0.08, 1 - blinkT) * lid;
  const LIMB = "#141118";
  const limb = (a: [number, number, number], b: [number, number, number], r = 0.022) => {
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = v.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    return <mesh geometry={G.cyl} material={toon(LIMB)} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q} scale={[r, len, r]} castShadow />;
  };
  const arm = (side: 1 | -1, a: number, e: number, hold?: React.ReactNode) => {
    const sh: [number, number, number] = [side * 0.2, 0.92, 0.02];
    const ar = a * d, er = (a + e) * d;
    const el: [number, number, number] = [sh[0] + side * 0.07 * Math.cos(ar), sh[1] - Math.cos(ar) * 0.22, sh[2] + Math.sin(ar) * 0.22];
    const hd: [number, number, number] = [el[0] + side * 0.02, el[1] - Math.cos(er) * 0.22, el[2] + Math.sin(er) * 0.22];
    return (
      <group key={side}>
        {limb(sh, el)}{limb(el, hd)}
        <Ink geo={G.sphere} color={LIMB} position={hd} scale={0.045} t={0.006} />
        {hold && <group position={hd}>{hold}</group>}
      </group>
    );
  };
  return (
    <group position={p.position} rotation={[0, p.yaw ?? 0, 0]} scale={scale}>
      <group position={[0, lift, 0]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.08, 0.5, 0]} rotation={[s * legSwing, 0, 0]}>
            {limb([0, 0, 0], [0, -0.48, 0.02], 0.024)}
            <Ink geo={G.sphere} color={LIMB} position={[0, -0.5, 0.06]} scale={[0.06, 0.035, 0.1]} t={0.006} />
          </group>
        ))}
        {/* bean body */}
        <Ink geo={capsule(0.21, 0.3)} color={body} position={[0, 0.78, 0]} scale={[1, 1, 0.85]} t={0.024} />
        {coat === "labcoat" && <Ink geo={G.box} color="#f4f2ec" position={[0, 0.72, 0.13]} scale={[0.36, 0.4, 0.06]} t={0.012} />}
        {coat === "uniform" && <Ink geo={G.box} color="#e8c040" position={[-0.09, 0.9, 0.17]} scale={[0.07, 0.07, 0.02]} t={0.008} />}
        {arm(-1, armL, elbowL)}{arm(1, armR, elbowR, holdR)}
        {/* big round head */}
        <group position={[0, 1.36, 0]} rotation={[headTilt * d * 0.3, headTurn * d, headTilt * d]}>
          <Ink geo={G.sphere} color={skin} scale={[0.36, 0.34, 0.33]} t={0.024} />
          {hat && <group>
            <Ink geo={new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)} color={hat} position={[0, 0.215, 0]} scale={[0.29, 0.17, 0.27]} t={0.02} />
            <Ink geo={G.cyl} color={hat} position={[0, 0.235, 0]} scale={[0.295, 0.05, 0.275]} t={0.02} />
          </group>}
          {faceR}
          {/* googly eyes: white discs, black pupils, outlined */}
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.115, 0.02, 0.3]}>
              <Ink geo={G.sphere} color="#fbfbf6" scale={[0.085, 0.1 * open, 0.04]} t={0.012} />
              <mesh geometry={G.sphere} material={toon("#0e0c12")} position={[look[0] * 0.004, -look[1] * 0.004, 0.035]} scale={[0.035, 0.04 * Math.min(1, open), 0.02]} />
              <mesh geometry={capsule(0.018, 0.08)} material={toon(brow)} position={[0, 0.13 + browY, 0.02]} rotation={[0, 0, Math.PI / 2 + s * browRot]} />
            </group>
          ))}
          {glasses && [-1, 1].map((s) => <mesh key={s} position={[s * 0.115, 0.02, 0.345]}><torusGeometry args={[0.095, 0.012, 8, 28]} /><meshBasicMaterial color="#141118" /></mesh>)}
          {/* mouth */}
          {mood === "shocked"
            ? <Ink geo={G.sphere} color="#3a1620" position={[0, -0.16, 0.29]} scale={[0.05, 0.06, 0.02]} t={0.008} />
            : mood === "confused" || mood === "worried"
              ? <mesh position={[0, -0.17, 0.3]} rotation={[0, 0, 0]}><torusGeometry args={[0.05, 0.013, 8, 24, Math.PI]} /><meshBasicMaterial color="#141118" /></mesh>
              : <mesh position={[mood === "smug" || mood === "sly" ? 0.03 : 0, -0.13, 0.31]} rotation={[0, 0, Math.PI + (mood === "smug" || mood === "sly" ? 0.35 : 0)]}><torusGeometry args={[mood === "happy" ? 0.07 : 0.05, 0.013, 8, 24, Math.PI]} /><meshBasicMaterial color="#141118" /></mesh>}
        </group>
      </group>
    </group>
  );
};
