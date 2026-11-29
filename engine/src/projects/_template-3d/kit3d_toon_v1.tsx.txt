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
    const g = c.getContext("2d")!; g.fillStyle = bg; g.fillRect(0, 0, w, h);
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
      <meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(glow, glow, glow)} />
    </mesh>
  );
};

// ---------- characters: egg head, capsule body, stick-ish limbs, mitten hands, 3D face ----------
export type Mood = "neutral" | "happy" | "worried" | "surprised" | "scared" | "sly" | "determined";
export type CharProps = {
  position: [number, number, number]; yaw?: number; coat: string; pants?: string; hair?: "tuft" | "bun" | "none"; hairColor?: string;
  mood?: Mood; blinkT?: number; look?: [number, number]; headTurn?: number; headTilt?: number;
  armL?: number; armR?: number; elbowL?: number; elbowR?: number; walk?: number; bob?: number; scale?: number; sweat?: number; glasses?: boolean;
};
const SKIN = "#f1ece2"; // ≤ 0.95, never pure white
const BROWS: Record<Mood, [number, number]> = { neutral: [0, 0], happy: [0.02, 0.15], worried: [0.02, -0.45], surprised: [0.05, 0.1], scared: [0.04, -0.5], sly: [-0.01, 0.35], determined: [-0.02, 0.45] };
export const Character: React.FC<CharProps> = (p) => {
  const { coat, pants = "#2b3047", hair = "tuft", hairColor = "#2a2230", mood = "neutral", blinkT = 0, look = [0, 0], headTurn = 0, headTilt = 0,
    armL = 8, armR = 8, elbowL = 0, elbowR = 0, walk = 0, bob = 0, scale = 1, sweat = 0, glasses = false } = p;
  const deg = Math.PI / 180;
  const legSwing = Math.sin(walk) * 0.5, step = Math.abs(Math.sin(walk)) * 0.03;
  const eyeOpen = Math.max(0.08, 1 - blinkT) * (mood === "surprised" || mood === "scared" ? 1.25 : mood === "sly" || mood === "determined" ? 0.7 : 1);
  const [browY, browRot] = BROWS[mood];
  const T = 0.016, TC = 0.02; // set / character ink
  const Arm: React.FC<{ side: 1 | -1; a: number; e: number }> = ({ side, a, e }) => (
    <group position={[side * 0.2, 1.0, 0]} rotation={[-a * deg, 0, side * 0.18]}>
      <Inked geo={capsule(0.045, 0.2)} color={coat} t={TC * 0.7} inkColor={INK_CHAR} position={[0, -0.13, 0]} />
      <group position={[0, -0.26, 0]} rotation={[e * deg, 0, 0]}>
        <Inked geo={capsule(0.04, 0.18)} color={coat} t={TC * 0.7} inkColor={INK_CHAR} position={[0, -0.11, 0]} />
        <Inked geo={G.sphere} color={SKIN} t={TC * 0.5} inkColor={INK_CHAR} position={[0, -0.24, 0]} scale={0.05} />
      </group>
    </group>
  );
  return (
    <group position={p.position} rotation={[0, p.yaw ?? 0, 0]} scale={scale}>
      <group position={[0, step + bob, 0]}>
        {/* legs + feet */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.085, 0.5, 0]} rotation={[s * legSwing, 0, 0]}>
            <Inked geo={capsule(0.055, 0.34)} color={pants} t={TC * 0.7} inkColor={INK_CHAR} position={[0, -0.24, 0]} />
            <Inked geo={G.sphere} color="#e9e4da" t={TC * 0.6} inkColor={INK_CHAR} position={[0, -0.47, 0.05]} scale={[0.075, 0.05, 0.11]} />
          </group>
        ))}
        {/* torso */}
        <Inked geo={capsule(0.18, 0.28)} color={coat} t={TC} inkColor={INK_CHAR} position={[0, 0.82, 0]} scale={[1, 1, 0.82]} />
        <Arm side={-1} a={armL} e={elbowL} />
        <Arm side={1} a={armR} e={elbowR} />
        {/* head */}
        <group position={[0, 1.36, 0]} rotation={[headTilt * deg * 0.3, headTurn * deg, headTilt * deg]}>
          <Inked geo={G.sphere} color={SKIN} t={TC} inkColor={INK_CHAR} scale={[0.27, 0.3, 0.25]} />
          {hair === "tuft" && <Inked geo={G.sphere} color={hairColor} t={TC * 0.6} inkColor={INK_CHAR} position={[0.02, 0.29, 0.02]} rotation={[0, 0, -0.5]} scale={[0.05, 0.09, 0.05]} />}
          {hair === "bun" && <Inked geo={G.sphere} color={hairColor} t={TC * 0.7} inkColor={INK_CHAR} position={[0, 0.26, -0.12]} scale={0.1} />}
          {/* eyes (with tiny highlight), following look */}
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.09 + look[0] * 0.003, 0.06 - look[1] * 0.002, 0.23]}>
              <mesh geometry={G.sphere} material={toon(INK_CHAR)} scale={[0.034, 0.052 * eyeOpen, 0.022]} />
              {eyeOpen > 0.4 && <mesh geometry={G.sphere} position={[0.009, 0.014, 0.017]} scale={0.007}><meshBasicMaterial color="#ffffff" /></mesh>}
              {/* brow */}
              <mesh geometry={G.box} material={toon(INK_CHAR)} position={[0, 0.09 + browY, 0.0]} rotation={[0, 0, s * browRot]} scale={[0.08, 0.02, 0.02]} />
            </group>
          ))}
          {glasses && [-1, 1].map((s) => <mesh key={s} position={[s * 0.085, 0.03, 0.245]}><torusGeometry args={[0.05, 0.008, 8, 24]} /><meshBasicMaterial color={INK_CHAR} /></mesh>)}
          {/* mouth: o-shape (surprised/scared), arc (happy/sly = smile, worried = frown), flat line (neutral/determined) */}
          {(mood === "surprised" || mood === "scared")
            ? <mesh geometry={G.sphere} material={toon("#3a1620")} position={[0, -0.105, 0.232]} scale={[0.034, mood === "scared" ? 0.05 : 0.04, 0.014]} />
            : (mood === "neutral" || mood === "determined")
              ? <mesh geometry={G.box} position={[0, -0.1, 0.236]} scale={[0.07, 0.014, 0.01]}><meshBasicMaterial color={INK_CHAR} /></mesh>
              : <mesh position={[0, mood === "worried" ? -0.125 : -0.085, 0.234]} rotation={[0, 0, mood === "worried" ? 0 : Math.PI]}>
                  <torusGeometry args={[0.045, 0.011, 8, 24, Math.PI]} /><meshBasicMaterial color={INK_CHAR} />
                </mesh>}
          {sweat > 0 && <mesh geometry={G.sphere} position={[0.2, 0.1 - (sweat % 1) * 0.05, 0.16]} scale={[0.022, 0.032, 0.022]}><meshToonMaterial color="#8fd3ff" gradientMap={toonRamp()} /></mesh>}
        </group>
      </group>
    </group>
  );
};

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
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl, exposure]);
  return null;
};
