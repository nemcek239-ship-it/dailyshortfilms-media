import React, { useMemo } from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Captions, CAPTION_FONT, clamp01, eio, eout, lerp, ramp, Sfx, Soundtrack } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "The Last Door" (9:16, 3D toon). Fiction from Marko's story queue (ChatGPT), our first 3D short.
// A sealed concrete room fills with water. Three doors: red handle, blue handle, no handle. The red door does nothing,
// the water reaches your neck, a message on the wall says "The exit is behind you", the wall behind you slides open
// and two eyes glow in the dark. Light: one warm caged bulb + red emergency lamp over a luminous blue night.
// Key frames: sixty f26 · filling water f89–110 · three doors f148–161 · red f210 · blue f264 · the last f302 · no handle f338–347 ·
// choose the red door f393–421 · Nothing happens f448 · neck f516 · notice f563 · "The exit is behind you" f644–685 ·
// turn around f709–721 · wall opening f749–786 · something f821 · darkness f867 · Would you enter f901–912.

export const FILM_FRAMES = VOICE_END + 66; // 988

export const SFX: Sfx[] = [
  [6, "sfx_flicker", 0.2], [26, "sfx_timer", 0.3], [86, "sfx_whoosh", 0.18], [146, "sfx_whoosh", 0.18],
  [210, "sfx_tag", 0.25], [264, "sfx_tag", 0.25], [347, "sfx_thud", 0.25],
  [400, "sfx_whoosh", 0.18], [421, "sfx_latch", 0.4], [436, "sfx_latch", 0.35], [448, "sfx_thud", 0.35], [516, "sfx_gulp", 0.35],
  [563, "sfx_wink", 0.25], [644, "sfx_reveal_hit", 0.35], [709, "sfx_whoosh", 0.22], [749, "sfx_slam", 0.25], [760, "sfx_flicker", 0.2],
  [840, "sfx_reveal_hit", 0.4], [901, "sfx_tick", 0.2],
];

// ---------- palette ----------
const INK = "#0c0c1e", SKIN = "#f3ead8", TEAL = "#1fb3a3", PANTS = "#2a3350";
const WALL = "#4a5680", WALL_D = "#3a4468", FLOOR = "#2e3658", WATER = "#2f78d8", WARM = "#ffb766", RED = "#ff3b30";

// ---------- helpers ----------
const rampTex = (() => {
  const n = 256, d = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1); d[i] = Math.round(255 * (0.42 + 0.58 * (x < 0.35 ? x * 0.6 / 0.35 * 0.6 : 0.36 + (x - 0.35) / 0.65 * 0.64))); }
  const t = new THREE.DataTexture(d, n, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
const Toon: React.FC<{ color: string; emissive?: string; ei?: number; transparent?: boolean; opacity?: number }> = ({ color, emissive = "#000000", ei = 0, transparent, opacity = 1 }) => (
  <meshToonMaterial color={color} gradientMap={rampTex} emissive={emissive} emissiveIntensity={ei} transparent={transparent} opacity={opacity} />
);
// a toon mesh + an inverted-hull ink outline (same geometry, back faces, scaled up around its own centre)
const Inked: React.FC<{ geo: React.ReactElement; color: string; w?: number; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number]; shadow?: boolean; ink?: string; emissive?: string; ei?: number }> =
  ({ geo, color, w = 0.035, position, rotation, scale, shadow = true, ink = INK, emissive, ei }) => (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh castShadow={shadow} receiveShadow>{geo}<Toon color={color} emissive={emissive} ei={ei} /></mesh>
      <mesh scale={1 + w}>{geo}<meshBasicMaterial color={ink} side={THREE.BackSide} /></mesh>
    </group>
  );
// painted text on a prop: unlit canvas texture (cached per string, bounded)
const texCache = new Map<string, THREE.CanvasTexture>();
const textTex = (text: string, color: string, w = 1024, h = 256, size = 150, font = `800 ${150}px ${CAPTION_FONT}`) => {
  const key = `${text}|${color}|${w}|${h}|${size}|${font}`;
  const hit = texCache.get(key); if (hit) return hit;
  if (texCache.size > 120) texCache.clear();
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; g.clearRect(0, 0, w, h); g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = font.replace(/\d+px/, `${size}px`); g.fillText(text, w / 2, h / 2 + size * 0.05);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
};
const Painted: React.FC<{ text: string; color: string; position: [number, number, number]; size: [number, number]; opacity?: number; rotation?: [number, number, number]; px?: number; w?: number; h?: number }> =
  ({ text, color, position, size, opacity = 1, rotation, px = 150, w = 1024, h = 256 }) => (
    <mesh position={position} rotation={rotation}><planeGeometry args={size} /><meshBasicMaterial map={textTex(text, color, w, h, px)} transparent opacity={opacity} depthWrite={false} toneMapped={false} /></mesh>
  );
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- the hero ("you", teal) ----------
type Mood = "neutral" | "worried" | "surprised" | "scared";
const Hero: React.FC<{ f: number; pos: [number, number, number]; rotY: number; mood: Mood; headYaw?: number; headPitch?: number; armR?: number; armRside?: number; armL?: number; bob?: number }> =
  ({ f, pos, rotY, mood, headYaw = 0, headPitch = 0, armR = 0, armRside = 0, armL = 0, bob = 0 }) => {
    // deterministic blink every ~3.9 s, 3 frames
    const q = (f + 17) % 117; const blink = q < 3 ? 0.12 : 1;
    const breathe = Math.sin(f * 0.11) * 0.012;
    const eyeH = (mood === "surprised" || mood === "scared" ? 1.25 : 1) * blink;
    const browTilt = { neutral: 0, worried: 0.32, surprised: 0.12, scared: 0.4 }[mood];
    const browUp = { neutral: 0, worried: 0.02, surprised: 0.07, scared: 0.06 }[mood];
    return (
      <group position={[pos[0], pos[1] + bob, pos[2]]} rotation={[0, rotY, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}><circleGeometry args={[0.45, 32]} /><meshBasicMaterial color="#000" transparent opacity={0.25} depthWrite={false} /></mesh>
        {/* legs + shoes */}
        {[-0.13, 0.13].map((x, i) => (
          <group key={i}>
            <Inked geo={<capsuleGeometry args={[0.095, 0.42, 6, 16]} />} color={PANTS} position={[x, 0.36, 0]} />
            <Inked geo={<sphereGeometry args={[0.13, 20, 14]} />} color="#f4f1ea" position={[x, 0.07, 0.06]} scale={[1, 0.6, 1.4]} />
          </group>
        ))}
        {/* torso */}
        <group position={[0, 0.98 + breathe, 0]}>
          <Inked geo={<capsuleGeometry args={[0.3, 0.34, 8, 24]} />} color={TEAL} scale={[1, 1, 0.82]} />
          <mesh position={[0, 0.02, 0.25]}><boxGeometry args={[0.02, 0.4, 0.02]} /><meshBasicMaterial color="#127a70" /></mesh>
        </group>
        {/* arms: shoulder pivots; armR/armL = forward swing (rad), armRside = outward */}
        {[[-1, armL, 0], [1, armR, armRside]].map(([s, fwd, side], i) => (
          <group key={i} position={[0.33 * s, 1.27 + breathe, 0]} rotation={[-fwd, 0, s * (0.12 + side)]}>
            <Inked geo={<capsuleGeometry args={[0.075, 0.36, 6, 14]} />} color={TEAL} position={[0, -0.26, 0]} />
            <Inked geo={<sphereGeometry args={[0.105, 18, 14]} />} color={SKIN} position={[0, -0.56, 0]} />
          </group>
        ))}
        {/* head: egg, ¾ face decal built from small meshes */}
        <group position={[0, 1.66 + breathe, 0]} rotation={[headPitch, headYaw, 0]}>
          <Inked geo={<sphereGeometry args={[0.36, 48, 32]} />} color={SKIN} scale={[1, 1.08, 0.96]} w={0.04} />
          {/* hair tuft */}
          <Inked geo={<torusGeometry args={[0.09, 0.028, 10, 24, Math.PI * 1.3]} />} color="#2b2230" position={[0.02, 0.4, 0.02]} rotation={[0, 0, 0.6]} w={0.2} shadow={false} />
          {/* eyes */}
          {[-0.12, 0.12].map((x, i) => (
            <group key={i} position={[x, 0.04, 0.325]}>
              <mesh scale={[0.05, 0.075 * eyeH, 0.03]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={INK} /></mesh>
              {blink > 0.5 && <mesh position={[0.015, 0.025 * eyeH, 0.03]}><sphereGeometry args={[0.014, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>}
              <mesh position={[0, 0.13 + browUp, -0.01]} rotation={[0, 0, (x < 0 ? 1 : -1) * browTilt]}><boxGeometry args={[0.11, 0.022, 0.03]} /><meshBasicMaterial color={INK} /></mesh>
            </group>
          ))}
          {/* mouth */}
          {mood === "surprised" || mood === "scared"
            ? <mesh position={[0, -0.14, 0.33]} scale={[0.045, 0.06, 0.02]}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color="#3a1420" /></mesh>
            : <mesh position={[0, -0.13, 0.335]} rotation={[0, 0, mood === "worried" ? 0 : Math.PI]}><torusGeometry args={[0.055, 0.012, 6, 16, Math.PI]} /><meshBasicMaterial color={INK} /></mesh>}
          {/* blush */}
          {[-0.2, 0.2].map((x, i) => <mesh key={i} position={[x, -0.07, 0.29]} rotation={[0, x * 1.6, 0]}><circleGeometry args={[0.04, 16]} /><meshBasicMaterial color="#f29a9a" transparent opacity={0.45} /></mesh>)}
          {(mood === "worried" || mood === "scared") && <mesh position={[0.3, 0.16, 0.18]} scale={[0.025, 0.04, 0.025]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#9fd8ff" /></mesh>}
        </group>
      </group>
    );
  };

// ---------- set: the sealed room ----------
const ROOM_W = 3.2, ROOM_D = 3.0, ROOM_H = 3.3; // half-width, half-depth, height
const DOORS: { x: number; handle: string | null; frame: string }[] = [
  { x: -1.6, handle: RED, frame: "#6b3a34" }, { x: 0, handle: "#3d7bff", frame: "#344a6b" }, { x: 1.6, handle: null, frame: "#4a4a52" },
];
const Door: React.FC<{ x: number; handle: string | null; frame: string; jiggle: number }> = ({ x, handle, frame, jiggle }) => (
  <group position={[x, 0, -ROOM_D + 0.02]}>
    <Inked geo={<boxGeometry args={[1.12, 2.3, 0.08]} />} color={frame} position={[0, 1.15, 0.02]} w={0.02} />
    <Inked geo={<boxGeometry args={[0.92, 2.15, 0.08]} />} color="#8a8f9e" position={[0, 1.08, 0.08]} w={0.02} />
    {[0.55, 1.55].map((y, i) => <mesh key={i} position={[0, y, 0.125]}><boxGeometry args={[0.7, 0.6, 0.01]} /><meshToonMaterial color="#7a7f8e" gradientMap={rampTex} /></mesh>)}
    {handle && (
      <group position={[0.32, 1.05, 0.15]} rotation={[0, 0, jiggle]}>
        <Inked geo={<sphereGeometry args={[0.05, 14, 10]} />} color={handle} emissive={handle} ei={0.25} w={0.12} />
        <Inked geo={<boxGeometry args={[0.2, 0.05, 0.05]} />} color={handle} emissive={handle} ei={0.25} position={[-0.1, 0, 0.03]} w={0.1} />
      </group>
    )}
  </group>
);
const Room: React.FC<{ f: number; level: number; open: number; msg: number; timer: string; alarm: number; jiggle: number; eyes: number }> = ({ f, level, open, msg, timer, alarm, jiggle, eyes }) => (
  <group>
    {/* floor, ceiling, walls (with a seam pattern) */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[ROOM_W * 2, ROOM_D * 2]} /><Toon color={FLOOR} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, ROOM_H, 0]}><planeGeometry args={[ROOM_W * 2, ROOM_D * 2]} /><Toon color="#2a3256" /></mesh>
    <mesh position={[0, ROOM_H / 2, -ROOM_D]} receiveShadow><planeGeometry args={[ROOM_W * 2, ROOM_H]} /><Toon color={WALL} /></mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * ROOM_W, ROOM_H / 2, 0]} rotation={[0, -s * Math.PI / 2, 0]} receiveShadow><planeGeometry args={[ROOM_D * 2, ROOM_H]} /><Toon color={WALL_D} /></mesh>
    ))}
    {Array.from({ length: 7 }, (_, i) => <mesh key={"h" + i} position={[0, 0.45 * (i + 1), -ROOM_D + 0.005]}><planeGeometry args={[ROOM_W * 2, 0.015]} /><meshBasicMaterial color="#3e4870" /></mesh>)}
    {Array.from({ length: 7 }, (_, i) => [-1, 1].map((s) => <mesh key={`s${i}${s}`} position={[s * (ROOM_W - 0.005), 0.45 * (i + 1), 0]} rotation={[0, -s * Math.PI / 2, 0]}><planeGeometry args={[ROOM_D * 2, 0.015]} /><meshBasicMaterial color="#323a5c" /></mesh>))}
    {/* pipes along the left wall + bolts: props for scale */}
    <Inked geo={<cylinderGeometry args={[0.06, 0.06, ROOM_D * 2, 16]} />} color="#7a6a5a" position={[-ROOM_W + 0.12, 2.6, 0]} rotation={[Math.PI / 2, 0, 0]} w={0.06} />
    <Inked geo={<cylinderGeometry args={[0.04, 0.04, ROOM_H, 12]} />} color="#7a6a5a" position={[-ROOM_W + 0.12, ROOM_H / 2, -1.2]} w={0.08} />
    <Inked geo={<cylinderGeometry args={[0.05, 0.05, ROOM_D * 2, 16]} />} color="#5d6a7a" position={[ROOM_W - 0.12, 2.9, 0]} rotation={[Math.PI / 2, 0, 0]} w={0.06} />
    {/* doors */}
    {DOORS.map((d, i) => <Door key={i} {...d} jiggle={i === 0 ? jiggle : 0} />)}
    {/* the countdown timer above the middle door (painted, unlit) */}
    <group position={[0, 2.72, -ROOM_D + 0.06]}>
      <Inked geo={<boxGeometry args={[1.0, 0.42, 0.1]} />} color="#1a1c26" w={0.03} />
      <Painted text={timer} color="#ff5a4a" position={[0, 0, 0.06]} size={[0.92, 0.32]} px={190} />
    </group>
    {/* red emergency lamp */}
    <group position={[-1.6, 2.6, -ROOM_D + 0.1]}>
      <Inked geo={<sphereGeometry args={[0.11, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />} color={RED} emissive={RED} ei={0.3 + alarm * 0.9} rotation={[Math.PI / 2, 0, 0]} w={0.08} />
    </group>
    {/* the message, scratched on the wall between the red and blue doors */}
    <Painted text="THE EXIT IS" color="#f4efe2" position={[-0.8, 1.98, -ROOM_D + 0.012]} size={[0.46, 0.115]} px={112} opacity={msg} />
    <Painted text="BEHIND YOU" color="#f4efe2" position={[-0.8, 1.8, -ROOM_D + 0.012]} size={[0.46, 0.115]} px={112} opacity={msg} />
    {/* the wall behind you: two panels that slide apart, darkness and two eyes inside */}
    <mesh position={[0, ROOM_H / 2, ROOM_D + 1.2]}><planeGeometry args={[ROOM_W * 2, ROOM_H]} /><meshBasicMaterial color="#03040c" side={THREE.DoubleSide} /></mesh>
    {eyes > 0.01 && [-0.12, 0.12].map((x, i) => (
      <group key={i} position={[0.15 + x, 1.75, ROOM_D + 0.66]}>
        <mesh scale={[0.09, 0.05 * (1 - (((f + 40) % 97) < 3 ? 0.8 : 0)), 0.02]}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color="#f0ffe0" transparent opacity={eyes} toneMapped={false} /></mesh>
        <mesh scale={0.13}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#b8ff9a" transparent opacity={eyes * 0.18} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      </group>
    ))}
    {eyes > 0.01 && <mesh position={[0.15, 1.1, ROOM_D + 1.05]}><capsuleGeometry args={[0.32, 1.2, 6, 16]} /><meshBasicMaterial color="#090b18" /></mesh>}
    {[-1, 1].map((s) => (
      <group key={s} position={[s * (ROOM_W / 2) + s * open * 1.5, ROOM_H / 2, ROOM_D]}>
        <mesh rotation={[0, Math.PI, 0]} receiveShadow><boxGeometry args={[ROOM_W, ROOM_H, 0.12]} /><Toon color={WALL_D} /></mesh>
        <mesh position={[-s * (ROOM_W / 2 - 0.02), 0, -0.07]}><boxGeometry args={[0.04, ROOM_H, 0.02]} /><meshBasicMaterial color={INK} /></mesh>
      </group>
    ))}
    {/* water: translucent sheet + foam rings + drifting bubbles */}
    {level > 0.02 && (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, level, 0]}><planeGeometry args={[ROOM_W * 2, ROOM_D * 2, 1, 1]} /><meshToonMaterial color={WATER} gradientMap={rampTex} transparent opacity={0.62} emissive="#0a3a8a" emissiveIntensity={0.35} depthWrite={false} /></mesh>
        {Array.from({ length: 14 }, (_, i) => {
          const x = (hash(i) - 0.5) * ROOM_W * 1.8, z = (hash(i + 50) - 0.5) * ROOM_D * 1.8, ph = (f * 0.02 + hash(i + 9)) % 1;
          return <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, level + 0.004, z]} scale={0.15 + ph * 0.6}><ringGeometry args={[0.9, 1, 32]} /><meshBasicMaterial color="#cfe8ff" transparent opacity={(1 - ph) * 0.35} depthWrite={false} /></mesh>;
        })}
        {Array.from({ length: 10 }, (_, i) => {
          const y = ((f * 0.012 + hash(i + 30)) % 1) * level;
          return <mesh key={"b" + i} position={[(hash(i + 70) - 0.5) * 4, y, (hash(i + 90) - 0.5) * 4]}><sphereGeometry args={[0.03 + hash(i) * 0.03, 8, 6]} /><meshBasicMaterial color="#cfe8ff" transparent opacity={0.5} /></mesh>;
        })}
      </group>
    )}
  </group>
);

// ---------- beat camera: key poses anchored to word frames ----------
type Pose = { f: number; p: [number, number, number]; l: [number, number, number]; fov: number; dur?: number };
const KEYS: Pose[] = [
  { f: 0, p: [2.5, 2.7, 1.8], l: [-0.2, 0.9, -1.2], fov: 68 },
  { f: 26, p: [0.35, 2.35, -1.2], l: [0, 2.62, -3], fov: 52 },
  { f: 64, p: [-0.5, 2.1, -1.0], l: [0, 2.5, -3], fov: 60 },
  { f: 89, p: [1.3, 0.42, -1.1], l: [0, 1.05, 0.3], fov: 74 },
  { f: 140, p: [1.7, 1.5, 1.4], l: [0, 1.15, -3], fov: 72 },
  { f: 190, p: [-0.7, 1.25, -1.9], l: [-1.28, 1.05, -2.9], fov: 52 },
  { f: 245, p: [0.85, 1.25, -1.9], l: [0.32, 1.05, -2.9], fov: 52 },
  { f: 299, p: [0.4, 1.8, -0.7], l: [1.6, 1.3, -3], fov: 58 },
  { f: 338, p: [1.0, 1.75, -1.4], l: [1.6, 1.35, -2.95], fov: 50 },
  { f: 393, p: [1.0, 1.7, 0.9], l: [-1.0, 1.2, -2.2], fov: 66, dur: 26 },
  { f: 421, p: [-0.1, 1.25, -2.6], l: [-1.3, 1.1, -2.8], fov: 56 },
  { f: 448, p: [0.35, 1.7, -2.7], l: [-1.2, 1.55, -2.3], fov: 48 },
  { f: 488, p: [0.3, 1.36, -2.75], l: [-1.2, 1.5, -2.3], fov: 52 },
  { f: 544, p: [0.2, 1.75, -2.0], l: [-1.0, 1.7, -2.6], fov: 55 },
  { f: 589, p: [-0.2, 1.8, -1.2], l: [-0.8, 1.88, -2.99], fov: 44 },
  { f: 644, p: [-0.5, 1.85, -1.6], l: [-0.8, 1.88, -2.99], fov: 38 },
  { f: 709, p: [-0.1, 1.7, -0.8], l: [-1.2, 1.5, -2.35], fov: 52 },
  { f: 745, p: [0.7, 1.8, -2.4], l: [0.1, 1.4, 3], fov: 68, dur: 24 },
  { f: 815, p: [-0.6, 1.55, -0.2], l: [0.15, 1.6, 3.2], fov: 58 },
  { f: 854, p: [-0.2, 1.6, 0.9], l: [0.15, 1.7, 3.2], fov: 46 },
  { f: 901, p: [-0.75, 1.62, -0.45], l: [-1.2, 1.45, -2.35], fov: 50 },
];
const lerp3 = (a: number[], b: number[], t: number) => a.map((v, i) => lerp(v, b[i], t)) as [number, number, number];
const camAt = (f: number) => {
  let k = 0; for (let i = 0; i < KEYS.length; i++) if (f >= KEYS[i].f - 6) k = i;
  const cur = KEYS[k], prev = KEYS[Math.max(0, k - 1)];
  const t = k === 0 ? 1 : eio(clamp01((f - (cur.f - 6)) / (cur.dur ?? 18)));
  let p = lerp3(prev.p, cur.p, t), l = lerp3(prev.l, cur.l, t);
  const fov = lerp(prev.fov, cur.fov, t);
  // between beats: a slow drift push (~3 %/s) and a small lateral arc
  const since = Math.max(0, f - cur.f - 12) / 30;
  const push = Math.min(0.12, since * 0.03);
  p = lerp3(p, l, push);
  const arc = Math.sin(f * 0.031) * 0.05 + Math.sin(f * 0.07 + 1) * 0.02;
  p = [p[0] + arc, p[1] + Math.sin(f * 0.043) * 0.02, p[2] + Math.cos(f * 0.037) * 0.03];
  return { p, l, fov };
};
const Rig: React.FC<{ f: number; shake: number }> = ({ f, shake }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { p, l, fov } = camAt(f);
  camera.position.set(p[0] + shake, p[1] + shake * 0.4, p[2]);
  camera.fov = fov; camera.near = 0.05; camera.far = 60; camera.updateProjectionMatrix();
  camera.lookAt(l[0], l[1], l[2]);
  camera.rotateZ(Math.sin(f * 0.02) * 0.012);
  return null;
};
const shakeAt = (f: number, at: number, amp = 0.03) => (f < at || f > at + 14 ? 0 : amp * Math.exp(-(f - at) / 4) * Math.cos(((f - at) / 5) * Math.PI * 2));

// ---------- the scene as a pure function of the frame ----------
const Scene: React.FC<{ f: number }> = ({ f }) => {
  const level = lerp(0.18, 1.32, eio(ramp(f, 0, 520))) + Math.sin(f * 0.09) * 0.01;
  const secs = Math.max(0, 60 - Math.floor(f / 30));
  const timer = `0:${String(secs).padStart(2, "0")}`;
  const alarm = 0.5 + 0.5 * Math.cos((f / 22) * Math.PI * 2);
  const jiggle = f >= 421 && f < 470 ? Math.sin((f - 421) * 1.3) * 0.35 * (1 - (f - 421) / 49) - 0.2 : 0;
  const msg = ramp(f, 556, 590);
  const open = eio(ramp(f, 749, 830)) * 0.55;
  const eyes = ramp(f, 832, 848);
  // hero blocking: wades to the red door (393–440), tries the handle, turns around (709–740)
  const walk = eio(ramp(f, 395, 440));
  const pos: [number, number, number] = [lerp(0, -1.2, walk), 0, lerp(0.2, -2.35, walk)];
  const turn = eio(ramp(f, 709, 742));
  const giveUp = eio(ramp(f, 452, 476));
  const rotY = lerp(Math.PI + lerp(0, 0.35, walk) - giveUp * 1.6, 0, turn);
  const bob = walk > 0 && walk < 1 ? Math.abs(Math.sin(f * 0.35)) * 0.05 : 0;
  const mood: Mood = f >= 832 ? "scared" : f >= 709 ? "surprised" : f >= 640 ? "surprised" : f >= 448 ? "worried" : f >= 89 ? "worried" : "neutral";
  const armR = f >= 412 && f < 480 ? 1.25 : f >= 488 && f < 540 ? 2.4 : walk > 0 && walk < 1 ? Math.sin(f * 0.35) * 0.35 : 0.1;
  const armL = f >= 488 && f < 540 ? 2.2 : walk > 0 && walk < 1 ? -Math.sin(f * 0.35) * 0.35 : 0.05;
  // head looks: up at the timer, to each door, at the message, at us at the end
  const headYaw = f < 140 ? 0 : f < 245 ? 0.35 : f < 299 ? 0 : f < 393 ? -0.4 : f >= 544 && f < 709 ? 0.55 : f >= 901 ? 0.25 : 0;
  const headPitch = f >= 26 && f < 89 ? -0.35 : f >= 488 && f < 540 ? -0.25 : 0;
  const shake = shakeAt(f, 448) + shakeAt(f, 516, 0.02) + shakeAt(f, 840, 0.035);
  return (
    <>
      <Rig f={f} shake={shake} />
      <color attach="background" args={["#05060f"]} />
      <hemisphereLight args={["#a0b0e0", "#1c2048", 1.0]} />
      {/* the caged ceiling bulb: warm key with shadows */}
      <spotLight position={[0.3, ROOM_H - 0.15, 0.2]} angle={1.05} penumbra={0.6} intensity={38} decay={2} distance={14} color={WARM} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.025} />
      <group position={[0.3, ROOM_H - 0.2, 0.2]}>
        <mesh><sphereGeometry args={[0.09, 16, 12]} /><meshBasicMaterial color="#fff2c8" toneMapped={false} /></mesh>
        <mesh><sphereGeometry args={[0.15, 8, 6]} /><meshBasicMaterial color="#3a2a20" wireframe /></mesh>
        <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.01, 0.01, 0.2, 6]} /><meshBasicMaterial color={INK} /></mesh>
      </group>
      {/* cool rim from the back left, the red emergency light, and the eerie glow from the opening */}
      <directionalLight position={[-3, 3, 4]} intensity={1.4} color="#8fa6ff" />
      <pointLight position={[-1.6, 2.4, -2.6]} intensity={1 + alarm * 2} decay={2} distance={5} color={RED} />
      {eyes > 0 && <pointLight position={[0.15, 1.7, 2.6]} intensity={eyes * 3} decay={2} distance={5} color="#b8ff9a" />}
      <Room f={f} level={level} open={open} msg={msg} timer={timer} alarm={alarm} jiggle={jiggle} eyes={eyes} />
      <Hero f={f} pos={pos} rotY={rotY} mood={mood} headYaw={headYaw} headPitch={headPitch} armR={armR} armL={armL} bob={bob} />
    </>
  );
};

export const LastDoorFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 16, FILM_FRAMES - 1));
  return (
    <AbsoluteFill style={{ backgroundColor: "#05060f" }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/last-door/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_room_tone" ambVol={0.5} sfx={SFX} />
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15 }}>
        <Scene f={f} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 42%, rgba(5,7,13,0) 55%, rgba(5,7,13,0.55) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(5,7,13,0) 66%, rgba(5,7,13,0.45) 76%, rgba(5,7,13,0.55) 100%)" }} />
      <Captions f={f} words={WORDS} chunks={CHUNKS} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};

// 9:16 cover: you at the red door, water at your neck, the message on the wall
export const LastDoorThumb: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#05060f" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15 }}>
      <Scene f={505} />
    </ThreeCanvas>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 42%, rgba(5,7,13,0) 55%, rgba(5,7,13,0.55) 100%)" }} />
    <div style={{ position: "absolute", top: 1300, width: "100%", textAlign: "center", fontFamily: CAPTION_FONT, fontWeight: 800, fontSize: 112, lineHeight: 1.1, color: "#fff", WebkitTextStroke: "18px #111", paintOrder: "stroke fill" }}>
      3 DOORS.<br /><span style={{ color: "#ffd84a" }}>60 SECONDS.</span>
    </div>
  </AbsoluteFill>
);
