import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Captions, Sfx, Soundtrack } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";
import { Bean, blink, CamKey, camAt, CameraRig, canvasTex, G, Glow, Ink, kick, lerp, P, ramp, RendererSetup, smoother } from "./kit3d";

// "But I Wore the Juice" (9:16, 3D, inked-painted look). True story: 1995, Pittsburgh — a man robbed two banks in daylight
// with no mask, smiled at the cameras, because he had rubbed lemon juice on his face (lemon juice = invisible ink).
// Police found him; shown the tapes he said "But I wore the juice." Psychologists David Dunning and Justin Kruger (Cornell)
// read about it and studied overconfidence: the Dunning–Kruger effect (1999). Sources: Britannica / Quartz (Dunning's own account),
// Wikipedia "1995 Greater Pittsburgh bank robberies". Dates differ between sources, so the script names only the year.
// Key frames: 1995 f38 · robbed f80 · banks f99 · daylight f163 · mask f199 · disguise f227 · smiled f271 · cameras f294 · secret f334 ·
// Lemon juice f362 · rubbed f402 · face f440 · invisible ink f498–525 · HIM f573 · Police f622 · tapes f695 · answer f734 · juice f782 ·
// psychologists f823 · effect f912 · So… f975 · sure f1014 · now f1040 · voice ends f1048.

export const FILM_FRAMES = VOICE_END + 72; // 1120
const ST = 0, BK = 40, KI = 80, HO = 120, SY = 160; // set origins (x)

export const SFX: Sfx[] = [
  [4, "sfx_whoosh", 0.25], [60, "sfx_footsteps", 0.25], [150, "sfx_whoosh", 0.22], [163, "sfx_sparkle", 0.25],
  [188, "sfx_whoosh", 0.2], [199, "sfx_pop", 0.35], [227, "sfx_pop", 0.35], [260, "sfx_whoosh", 0.22], [292, "sfx_ding", 0.25],
  [328, "sfx_whoosh", 0.22], [362, "sfx_pop", 0.4], [394, "sfx_whoosh", 0.2], [405, "sfx_splash", 0.2],
  [458, "sfx_whoosh", 0.2], [500, "sfx_sparkle", 0.3], [558, "sfx_whoosh", 0.2], [573, "sfx_ding", 0.3],
  [616, "sfx_whoosh", 0.25], [640, "sfx_thud", 0.35], [652, "sfx_thud", 0.35], [688, "sfx_whoosh", 0.2], [700, "sfx_reveal_hit", 0.3],
  [768, "sfx_whoosh", 0.22], [782, "sfx_gulp", 0.35], [813, "sfx_whoosh", 0.22], [830, "sfx_riffle", 0.35], [912, "sfx_tick", 0.3],
  [968, "sfx_whoosh", 0.22], [1014, "sfx_ding", 0.25],
];

// ---------- cameras (a new framing every ~1 s; hard cuts only between sets) ----------
const CAMS: CamKey[] = [
  // street + bank, day
  { f: 0, pose: { pos: [ST + 2.6, 0.5, 3.2], look: [ST - 0.4, 1.6, -5], fov: 64, roll: -3 } },
  { f: 34, dur: 22, pose: { pos: [ST + 2.0, 0.9, 1.6], look: [ST - 0.6, 1.4, -4.4], fov: 60 } },            // 1995
  { f: 78, dur: 20, pose: { pos: [ST - 1.4, 1.4, -1.4], look: [ST - 0.2, 1.2, -4.6], fov: 56, roll: 3 } },  // robbed (orbit)
  { f: 97, dur: 30, pose: { pos: [ST - 2.6, 3.6, 2.6], look: [ST, 2.2, -6], fov: 62 } },                     // two banks: crane up, the facade
  { f: 150, dur: 16, ease: "out", pose: { pos: [ST + 0.4, 1.2, -2.6], look: [ST + 1.8, 7, -12], fov: 66 } },  // whip up: the sun, broad daylight
  { f: 188, dur: 1, pose: { pos: [ST + 0.15, 1.38, -3.0], look: [ST + 0.05, 1.38, -4.6], fov: 50 } },        // cut: his face, no mask
  { f: 197, dur: 6, ease: "out", pose: { pos: [ST + 0.12, 1.38, -3.4], look: [ST + 0.05, 1.38, -4.6], fov: 46 } },
  { f: 225, dur: 20, pose: { pos: [ST - 0.7, 1.45, -3.3], look: [ST + 0.05, 1.38, -4.6], fov: 48, roll: 4 } }, // no disguise (orbit)
  // bank interior
  { f: 259, dur: 1, pose: { pos: [BK + 2.3, 2.7, 2.4], look: [BK, 1.3, -0.5], fov: 60, roll: -4 } },         // cut: the security camera's view
  { f: 270, dur: 18, pose: { pos: [BK + 1.6, 2.45, 1.4], look: [BK, 1.4, -0.5], fov: 54, roll: -4 } },        // he smiles at it
  { f: 292, dur: 16, pose: { pos: [BK + 2.55, 2.9, 2.0], look: [BK + 2.85, 2.95, 2.75], fov: 50 } },          // the camera itself
  // kitchen, night
  { f: 327, dur: 1, pose: { pos: [KI + 0.2, 1.7, 0.7], look: [KI + 0.1, 0.95, -0.4], fov: 50 } },            // cut: his secret?
  { f: 358, dur: 8, ease: "out", pose: { pos: [KI + 0.15, 1.5, 0.2], look: [KI + 0.1, 0.95, -0.4], fov: 40 } }, // LEMON JUICE (punch)
  { f: 394, dur: 1, pose: { pos: [KI + 0.9, 1.5, 1.6], look: [KI - 0.4, 1.35, 0.4], fov: 52 } },              // cut: he rubs it on his face
  { f: 420, dur: 26, pose: { pos: [KI + 0.3, 1.45, 1.4], look: [KI - 0.4, 1.4, 0.4], fov: 46, roll: 3 } },
  { f: 458, dur: 1, pose: { pos: [KI + 0.55, 1.4, 0.2], look: [KI + 0.55, 0.9, -0.45], fov: 50 } },           // cut: paper + candle
  { f: 494, dur: 30, pose: { pos: [KI + 0.55, 1.25, -0.05], look: [KI + 0.55, 0.91, -0.45], fov: 44 } },     // the hidden words appear
  { f: 558, dur: 1, pose: { pos: [KI - 0.2, 1.2, 2.2], look: [KI - 0.4, 1.35, 0.4], fov: 52, roll: -3 } },    // cut: proud pose
  { f: 571, dur: 8, ease: "out", pose: { pos: [KI - 0.3, 1.3, 1.6], look: [KI - 0.4, 1.4, 0.4], fov: 46 } },  // HIM (punch)
  // house, night
  { f: 615, dur: 1, pose: { pos: [HO + 3.2, 1.1, 4.2], look: [HO, 1.6, 0], fov: 62, roll: 3 } },              // cut: police at his door
  { f: 630, dur: 40, pose: { pos: [HO + 2.0, 1.4, 2.8], look: [HO, 1.5, 0], fov: 56 } },
  { f: 688, dur: 18, pose: { pos: [HO - 1.4, 1.5, 2.2], look: [HO + 0.2, 1.4, 0.5], fov: 52, roll: -3 } },    // the tape on a TV
  { f: 730, dur: 20, pose: { pos: [HO - 0.3, 1.45, 2.3], look: [HO, 1.4, 0.2], fov: 44 } },                   // his answer
  { f: 768, dur: 1, pose: { pos: [HO + 0.1, 1.4, 1.75], look: [HO, 1.3, 0.2], fov: 50, roll: 4 } },          // cut: "but I wore the juice"
  // study
  { f: 812, dur: 1, pose: { pos: [SY + 1.6, 1.4, 3.0], look: [SY, 1.2, 0], fov: 58 } },                       // cut: two psychologists
  { f: 850, dur: 40, pose: { pos: [SY + 0.6, 1.25, 1.6], look: [SY, 1.0, 0.2], fov: 50 } },                  // the newspaper
  { f: 905, dur: 22, pose: { pos: [SY + 0.2, 2.0, 1.6], look: [SY + 0.1, 2.05, -1.9], fov: 52 } },           // the curve on the board
  // ending: him, holding the lemon, to us
  { f: 967, dur: 1, pose: { pos: [ST + 0.1, 1.4, -2.6], look: [ST + 0.05, 1.38, -4.6], fov: 52 } },
  { f: 1010, dur: 60, pose: { pos: [ST + 0.08, 1.38, -3.25], look: [ST + 0.05, 1.38, -4.6], fov: 46 } },
];

// ---------- sets ----------
const Sky: React.FC<{ x: number; night?: boolean }> = ({ x, night }) => (
  <mesh position={[x, 6, -25]}><planeGeometry args={[60, 30]} /><meshBasicMaterial map={night ? P.stars() : P.day()} toneMapped={false} /></mesh>
);
const Bush: React.FC<{ position: [number, number, number]; s?: number }> = ({ position, s = 1 }) => (
  <group position={position} scale={s}>
    {[[0, 0.35, 0, 0.5], [0.45, 0.3, 0.05, 0.38], [-0.42, 0.28, 0.02, 0.36]].map(([x, y, z, r], i) => <Ink key={i} geo={G.sphere} map={P.leaves()} position={[x, y, z]} scale={[r, r * 0.8, r * 0.8]} t={0.02} />)}
  </group>
);
const Street: React.FC<{ f: number }> = ({ f }) => (
  <group>
    <Sky x={ST} />
    {/* sun */}
    <mesh position={[ST + 6, 14, -22]}><circleGeometry args={[1.6, 40]} /><meshBasicMaterial color={new THREE.Color(1.6, 1.4, 0.9)} toneMapped={false} /></mesh>
    <Glow position={[ST + 6, 14, -21.9]} size={9} opacity={0.6} />
    <Ink geo={G.box} map={P.grass()} position={[ST, -0.05, -2]} scale={[30, 0.1, 30]} t={0} />
    <Ink geo={G.box} map={P.pave()} position={[ST, 0.01, -2.2]} scale={[30, 0.04, 4.6]} t={0.012} />
    {/* bank facade: brick, columns, steps, sign */}
    <Ink geo={G.box} map={P.brick("#c4664a")} position={[ST, 2.6, -6.2]} scale={[9, 5.2, 1.2]} />
    <Ink geo={G.box} color="#e9e1cf" position={[ST, 5.3, -5.5]} scale={[9.4, 0.5, 0.4]} />
    {[-2.4, -1.2, 1.2, 2.4].map((x) => <Ink key={x} geo={G.cyl} color="#efe7d6" position={[ST + x, 2.0, -5.35]} scale={[0.22, 4.0, 0.22]} />)}
    {[0, 1, 2].map((k) => <Ink key={k} geo={G.box} color="#d8d0c0" position={[ST, 0.08 + k * 0.12, -5.0 + k * 0.25]} scale={[3.4 - k * 0.4, 0.14, 0.6]} t={0.014} />)}
    <Ink geo={G.box} color="#3a2a22" position={[ST, 1.3, -5.55]} scale={[1.4, 2.4, 0.1]} />
    <Ink geo={G.box} color="#9fd2e8" emissive="#9fd2e8" ei={0.15} position={[ST, 1.55, -5.48]} scale={[1.0, 1.3, 0.04]} t={0.012} />
    <Ink geo={G.box} color="#1d3a6a" position={[ST, 3.4, -5.5]} scale={[2.6, 0.7, 0.1]} />
    <mesh position={[ST, 3.4, -5.44]}><planeGeometry args={[2.3, 0.5]} /><meshBasicMaterial map={canvasTex("banksign", 512, 112, (g, w, h) => { g.fillStyle = "#1d3a6a"; g.fillRect(0, 0, w, h); g.fillStyle = "#f2d27a"; g.font = "800 84px InterLocal, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BANK", w / 2, h / 2 + 4); })} toneMapped={false} /></mesh>
    {[-3.4, 3.4].map((x) => <Ink key={x} geo={G.box} color="#9fd2e8" position={[ST + x, 2.0, -5.55]} scale={[1.2, 1.3, 0.06]} t={0.014} />)}
    {/* street props: lamp post, trash can, bushes, hydrant, a car */}
    <Ink geo={G.cyl} color="#2a3348" position={[ST + 3.6, 1.8, -3.0]} scale={[0.07, 3.6, 0.07]} />
    <Ink geo={G.sphere} color="#f4ecd0" position={[ST + 3.6, 3.7, -3.0]} scale={0.2} />
    <Ink geo={G.cyl} color="#4a8a5a" position={[ST - 3.6, 0.45, -3.4]} scale={[0.3, 0.9, 0.3]} />
    <Ink geo={G.cyl} color="#d8443a" position={[ST + 2.4, 0.3, -2.2]} scale={[0.15, 0.6, 0.15]} />
    <Bush position={[ST - 3.4, 0, -5.0]} s={1.1} /><Bush position={[ST + 3.6, 0, -5.0]} s={1.0} />
    <group position={[ST - 4.6, 0, 0.6]} rotation={[0, 0.2, 0]}>
      <Ink geo={G.box} color="#e8c040" position={[0, 0.55, 0]} scale={[1.8, 0.6, 3.6]} />
      <Ink geo={G.box} color="#9fd2e8" position={[0, 1.05, -0.2]} scale={[1.6, 0.5, 1.8]} t={0.018} />
      {[[-0.9, 1.2], [0.9, 1.2], [-0.9, -1.2], [0.9, -1.2]].map(([x, z], i) => <Ink key={i} geo={G.cyl} color="#1d1a22" position={[x, 0.3, z]} rotation={[0, 0, Math.PI / 2]} scale={[0.3, 0.2, 0.3]} />)}
    </group>
  </group>
);
const BankInside: React.FC = () => (
  <group>
    <Ink geo={G.box} map={P.tiles("#d8cdb6", "#b9ad94")} position={[BK, -0.05, 0]} scale={[8, 0.1, 8]} t={0} />
    <Ink geo={G.box} color="#c9b48a" position={[BK, 2, -2.6]} scale={[8, 4, 0.2]} t={0.02} />
    <Ink geo={G.box} color="#b8a07a" position={[BK + 3.2, 2, 0]} scale={[0.2, 4, 8]} t={0.02} />
    <Ink geo={G.box} color="#b8a07a" position={[BK - 3.2, 2, 0]} scale={[0.2, 4, 8]} t={0.02} />
    <Ink geo={G.box} color="#6a3a2a" position={[BK - 0.4, 0.55, -1.6]} scale={[4.2, 1.1, 0.7]} />
    <Ink geo={G.box} color="#e9e1cf" position={[BK - 0.4, 1.12, -1.6]} scale={[4.3, 0.06, 0.8]} t={0.014} />
    {[-1.8, -0.4, 1.0].map((x) => <Ink key={x} geo={G.box} color="#9fd2e8" position={[BK + x, 1.6, -1.6]} scale={[1.1, 0.9, 0.04]} t={0.014} />)}
    {/* a clerk behind the glass, hands up */}
    <Bean position={[BK - 0.4, 0.15, -2.15]} body="#3a6a8a" skin="#c68a5e" mood="shocked" armL={150} armR={150} />
    {/* the security camera on the wall */}
    <group position={[BK + 2.85, 2.95, 2.75]} rotation={[0.35, -2.4, 0]}>
      <Ink geo={G.box} color="#e9e6dc" scale={[0.24, 0.22, 0.46]} t={0.014} />
      <Ink geo={G.cyl} color="#1d1a22" position={[0, 0, 0.26]} rotation={[Math.PI / 2, 0, 0]} scale={[0.08, 0.08, 0.08]} t={0.01} />
      <mesh position={[0.08, 0.08, 0.235]}><sphereGeometry args={[0.022, 12, 8]} /><meshBasicMaterial color={new THREE.Color(2, 0.3, 0.2)} toneMapped={false} /></mesh>
    </group>
    <Ink geo={G.box} color="#e9e1cf" position={[BK, 3.95, 0]} scale={[8, 0.1, 8]} t={0} />
    {[-1.5, 1.5].map((x) => <group key={x}><Ink geo={G.cyl} color="#2a2630" position={[BK + x, 3.7, 0.6]} scale={[0.02, 0.5, 0.02]} t={0} /><mesh position={[BK + x, 3.4, 0.6]}><sphereGeometry args={[0.16, 16, 12]} /><meshBasicMaterial color={new THREE.Color(1.5, 1.3, 1)} toneMapped={false} /></mesh></group>)}
  </group>
);
const Kitchen: React.FC<{ f: number }> = ({ f }) => {
  const reveal = smoother(ramp(f, 498, 545));
  const flame = 1 + Math.sin(f * 0.25) * 0.08;
  return (
    <group>
      <Ink geo={G.box} map={P.tiles("#e9e1cf", "#7aa6b8")} position={[KI, -0.05, 0]} scale={[7, 0.1, 7]} t={0} />
      <Ink geo={G.box} color="#e6b870" position={[KI, 1.8, -1.6]} scale={[7, 3.6, 0.2]} t={0.02} />
      <Ink geo={G.box} color="#d9a85e" position={[KI - 2.6, 1.8, 0]} scale={[0.2, 3.6, 7]} t={0.02} />
      {/* window to the night */}
      <Ink geo={G.box} color="#f4ecd8" position={[KI - 1.2, 2.1, -1.48]} scale={[1.2, 1.0, 0.06]} />
      <mesh position={[KI - 1.2, 2.1, -1.44]}><planeGeometry args={[1.0, 0.8]} /><meshBasicMaterial map={P.stars()} toneMapped={false} /></mesh>
      {/* cabinets + fridge */}
      <Ink geo={G.box} color="#5a8a9a" position={[KI + 1.6, 0.45, -1.2]} scale={[2.2, 0.9, 0.6]} />
      <Ink geo={G.box} color="#e9e1cf" position={[KI + 1.6, 0.92, -1.2]} scale={[2.25, 0.06, 0.65]} t={0.014} />
      <Ink geo={G.box} color="#5a8a9a" position={[KI + 1.6, 2.6, -1.35]} scale={[2.2, 0.8, 0.4]} />
      <Ink geo={G.box} color="#f4f2ec" position={[KI - 1.9, 1.0, -1.1]} scale={[0.8, 2.0, 0.8]} />
      {/* table with the lemons, a juicer, the paper and the candle */}
      <Ink geo={G.box} color="#8a5a3a" position={[KI + 0.3, 0.86, -0.45]} scale={[1.8, 0.07, 1.0]} />
      {[[-0.5, -0.8], [1.1, -0.8], [-0.5, -0.1], [1.1, -0.1]].map(([x, z], i) => <Ink key={i} geo={G.box} color="#6a4228" position={[KI + x, 0.42, z]} scale={[0.07, 0.84, 0.07]} t={0.012} />)}
      {[[-0.05, -0.55, 0], [0.15, -0.35, 0.6], [-0.25, -0.3, 1.2]].map(([x, z, r], i) => <Ink key={i} geo={G.sphere} map={P.lemon()} position={[KI + 0.1 + x, 0.96, z]} rotation={[0, r, 0.3]} scale={[0.09, 0.07, 0.07]} t={0.012} />)}
      <Ink geo={G.cyl} color="#e9e6dc" position={[KI - 0.1, 0.93, -0.15]} scale={[0.12, 0.06, 0.12]} t={0.012} />
      {/* paper + candle: the hidden words appear as it warms */}
      <group position={[KI + 0.55, 0.905, -0.45]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.42, 0.3]} /><meshBasicMaterial map={canvasTex("inkpaper", 512, 360, (g, w, h) => { g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, w, h); })} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}><planeGeometry args={[0.42, 0.3]} /><meshBasicMaterial transparent opacity={reveal} depthWrite={false} map={canvasTex("inkwords", 512, 360, (g, w, h) => { g.fillStyle = "#8a4a1a"; g.font = "800 96px InterLocal, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("I SEE", w / 2, h / 2 - 50); g.fillText("YOU", w / 2, h / 2 + 60); })} /></mesh>
        <Ink geo={G.cyl} color="#f4ecd8" position={[0.3, 0.08, 0.1]} scale={[0.035, 0.16, 0.035]} t={0.008} />
        <mesh position={[0.3, 0.18, 0.1]} scale={[0.018 * flame, 0.04 * flame, 0.018]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color={new THREE.Color(2.2, 1.4, 0.4)} toneMapped={false} /></mesh>
        <Glow position={[0.3, 0.19, 0.12]} size={0.35 * flame} opacity={0.7} />
      </group>
      {/* bulb */}
      <mesh position={[KI + 0.3, 2.9, 0]}><sphereGeometry args={[0.12, 16, 12]} /><meshBasicMaterial color={new THREE.Color(1.8, 1.4, 0.9)} toneMapped={false} /></mesh>
      <Glow position={[KI + 0.3, 2.9, 0.05]} size={1.0} opacity={0.6} />
    </group>
  );
};
const House: React.FC<{ f: number }> = ({ f }) => {
  const pol = 0.5 + 0.5 * Math.sin((f / 30) * Math.PI * 2 * 0.9); // ~0.9 Hz, slow (no strobing)
  return (
    <group>
      <Sky x={HO} night />
      <Ink geo={G.box} map={P.grass()} position={[HO, -0.05, 2]} scale={[30, 0.1, 30]} t={0} />
      <Ink geo={G.box} map={P.siding("#3f6ad8")} position={[HO, 2.2, -0.6]} scale={[9, 4.4, 1]} />
      <Ink geo={G.box} color="#e9e6f0" position={[HO, 1.1, -0.06]} scale={[1.2, 2.2, 0.08]} />
      <Ink geo={G.box} color="#2a2a4a" position={[HO, 1.05, -0.02]} scale={[1.0, 2.05, 0.06]} t={0.012} />
      {[-2.6, 2.6].map((x) => <group key={x}><Ink geo={G.box} color="#e9e6f0" position={[HO + x, 2.0, -0.06]} scale={[1.3, 1.2, 0.08]} /><mesh position={[HO + x, 2.0, -0.01]}><planeGeometry args={[1.1, 1.0]} /><meshBasicMaterial color={new THREE.Color(1.2, 0.95, 0.55)} toneMapped={false} /></mesh></group>)}
      <Ink geo={G.box} color="#d8d0c0" position={[HO, 0.08, 0.55]} scale={[2.2, 0.16, 1.1]} t={0.014} />
      {/* porch light */}
      <Ink geo={G.box} color="#2a2630" position={[HO + 0.85, 2.35, 0.0]} scale={[0.14, 0.24, 0.12]} t={0.01} />
      <mesh position={[HO + 0.85, 2.3, 0.08]}><sphereGeometry args={[0.07, 12, 10]} /><meshBasicMaterial color={new THREE.Color(2, 1.6, 0.9)} toneMapped={false} /></mesh>
      <Glow position={[HO + 0.85, 2.3, 0.15]} size={0.9} opacity={0.65} />
      {/* bushes, stepping stones, an AC unit, a pumpkin */}
      <Bush position={[HO - 2.2, 0, 0.3]} s={0.9} /><Bush position={[HO + 2.4, 0, 0.3]} s={0.85} />
      {[[0.3, 1.6], [-0.2, 2.5], [0.4, 3.4]].map(([x, z], i) => <Ink key={i} geo={G.cyl} color="#b9bcc8" position={[HO + x, 0.02, z]} scale={[0.32, 0.04, 0.24]} t={0.01} />)}
      <Ink geo={G.box} color="#d8dae2" position={[HO + 3.6, 0.4, 0.1]} scale={[0.9, 0.8, 0.8]} />
      <Ink geo={G.sphere} color="#e8862a" position={[HO - 1.5, 0.18, 1.0]} scale={[0.22, 0.18, 0.22]} t={0.014} />
      {/* police car at the curb, its lights pulsing slowly */}
      <group position={[HO + 4.2, 0, 4.6]} rotation={[0, -0.5, 0]}>
        <Ink geo={G.box} color="#1d2a5a" position={[0, 0.55, 0]} scale={[1.8, 0.6, 3.8]} />
        <Ink geo={G.box} color="#f4f2ec" position={[0, 0.55, 0]} scale={[1.82, 0.25, 1.2]} t={0} />
        <Ink geo={G.box} color="#9fd2e8" position={[0, 1.05, 0.1]} scale={[1.6, 0.5, 1.9]} t={0.018} />
        <mesh position={[-0.3, 1.38, 0.1]}><boxGeometry args={[0.45, 0.14, 0.25]} /><meshBasicMaterial color={new THREE.Color(0.4 + 2 * pol, 0.1, 0.1)} toneMapped={false} /></mesh>
        <mesh position={[0.3, 1.38, 0.1]}><boxGeometry args={[0.45, 0.14, 0.25]} /><meshBasicMaterial color={new THREE.Color(0.1, 0.2, 0.4 + 2 * (1 - pol))} toneMapped={false} /></mesh>
      </group>
      <pointLight position={[HO + 3.8, 1.8, 4.2]} intensity={3 * pol} distance={8} decay={2} color="#ff3a3a" />
      <pointLight position={[HO + 4.6, 1.8, 4.2]} intensity={3 * (1 - pol)} distance={8} decay={2} color="#3a6aff" />
    </group>
  );
};
const TV: React.FC<{ on: number }> = ({ on }) => (
  <group>
    <Ink geo={G.box} color="#2a2630" scale={[0.62, 0.48, 0.32]} t={0.014} />
    <mesh position={[0, 0.02, 0.165]}><planeGeometry args={[0.52, 0.38]} /><meshBasicMaterial toneMapped={false} color={new THREE.Color(on, on, on)} map={canvasTex("tvface", 320, 240, (g, w, h) => {
      g.fillStyle = "#5a6a7a"; g.fillRect(0, 0, w, h); g.fillStyle = "#c9b48a"; g.fillRect(0, h * 0.7, w, h * 0.3);
      g.fillStyle = "#f0c49c"; g.strokeStyle = "#111"; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h * 0.42, 62, 0, 6.3); g.fill(); g.stroke();
      g.fillStyle = "#b03a3a"; g.beginPath(); g.arc(w / 2, h * 0.36, 64, Math.PI, 0); g.fill(); g.stroke();
      g.fillStyle = "#fff"; [[-24, 0], [24, 0]].forEach(([dx]) => { g.beginPath(); g.ellipse(w / 2 + dx, h * 0.45, 16, 19, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.arc(w / 2 + dx, h * 0.46, 6, 0, 6.3); g.fill(); g.fillStyle = "#fff"; });
      g.beginPath(); g.arc(w / 2, h * 0.56, 22, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      g.fillStyle = "#e03a3a"; g.font = "800 22px InterLocal, sans-serif"; g.fillText("● REC", 14, 30);
    })} /></mesh>
  </group>
);
const Study: React.FC<{ f: number }> = ({ f }) => {
  const curve = smoother(ramp(f, 905, 960));
  const steps = Math.round(curve * 12);
  return (
    <group>
      <Ink geo={G.box} map={P.tiles("#8a5a3a", "#7a4e32")} position={[SY, -0.05, 0]} scale={[7, 0.1, 7]} t={0} />
      <Ink geo={G.box} color="#6a8a6a" position={[SY, 1.8, -2.1]} scale={[7, 3.6, 0.2]} t={0.02} />
      {/* chalkboard with the confidence curve drawing itself */}
      <Ink geo={G.box} color="#6a4228" position={[SY + 0.1, 2.05, -1.95]} scale={[2.6, 1.5, 0.08]} />
      <mesh position={[SY + 0.1, 2.05, -1.9]}><planeGeometry args={[2.4, 1.3]} /><meshBasicMaterial map={canvasTex("board" + steps, 640, 340, (g, w, h) => {
        g.fillStyle = "#2a4a3a"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(240,240,230,0.9)"; g.lineWidth = 6; g.lineCap = "round";
        g.beginPath(); g.moveTo(50, 30); g.lineTo(50, h - 40); g.lineTo(w - 30, h - 40); g.stroke();
        const pts = Array.from({ length: 61 }, (_, i) => { const x = i / 60; const y = 0.85 * Math.exp(-Math.pow((x - 0.14) / 0.08, 2)) + 0.12 + 0.55 * Math.max(0, x - 0.35) / 0.65 - 0.1 * Math.exp(-Math.pow((x - 0.35) / 0.1, 2)); return [60 + x * (w - 110), h - 50 - y * (h - 110)]; });
        const n = Math.round((steps / 12) * 60); g.strokeStyle = "#f2d27a"; g.lineWidth = 8; g.beginPath(); pts.slice(0, n + 1).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      })} toneMapped={false} /></mesh>
      {/* desk, newspaper, lamp, bookshelf */}
      <Ink geo={G.box} color="#7a4e32" position={[SY, 0.8, 0.0]} scale={[2.4, 0.08, 1.0]} />
      {[[-1.05, -0.4], [1.05, -0.4], [-1.05, 0.4], [1.05, 0.4]].map(([x, z], i) => <Ink key={i} geo={G.box} color="#5a3a22" position={[SY + x, 0.4, z]} scale={[0.08, 0.8, 0.08]} t={0.012} />)}
      <group position={[SY + 0.05, 0.845, 0.15]} rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
        <mesh><planeGeometry args={[0.9, 0.6]} /><meshBasicMaterial map={canvasTex("paper", 640, 430, (g, w, h) => {
          g.fillStyle = "#efe8d8"; g.fillRect(0, 0, w, h); g.fillStyle = "#1a1a1a"; g.font = "800 58px InterLocal, sans-serif"; g.textAlign = "center"; g.fillText("LEMON JUICE", w / 2, 78); g.fillText("ROBBER CAUGHT", w / 2, 146);
          g.fillStyle = "#888"; g.fillRect(40, 180, 240, 200); for (let i = 0; i < 9; i++) { g.fillStyle = "#9a9a9a"; g.fillRect(310, 186 + i * 22, 290 - (i % 3) * 30, 9); }
        })} /></mesh>
      </group>
      <Ink geo={G.cyl} color="#2a6a4a" position={[SY - 0.9, 1.05, -0.2]} scale={[0.04, 0.5, 0.04]} t={0.01} />
      <Ink geo={G.cyl} color="#2a6a4a" emissive="#ffd08a" ei={0.4} position={[SY - 0.9, 1.32, -0.1]} rotation={[0.5, 0, 0]} scale={[0.14, 0.12, 0.14]} t={0.012} />
      <Glow position={[SY - 0.9, 1.25, 0.0]} size={0.5} opacity={0.55} />
      {Array.from({ length: 5 }, (_, i) => <Ink key={i} geo={G.box} color={["#b5543c", "#3d6f8f", "#d9a441", "#5e8c5a", "#7a4f8c"][i]} position={[SY + 2.2 + i * 0.1, 1.2, -1.8]} scale={[0.08, 0.5, 0.35]} t={0.01} />)}
      <Ink geo={G.box} color="#6a4228" position={[SY + 2.4, 0.95, -1.8]} scale={[0.8, 0.04, 0.4]} t={0.01} />
      {/* the two psychologists */}
      <Bean position={[SY - 0.45, 0.0, -0.75]} body="#f4f2ec" skin="#f0c49c" glasses coat="labcoat" mood={f > 905 ? "happy" : "neutral"} blinkT={blink(f, 21)} look={[2, 6]} armR={60} elbowR={-40} />
      <Bean position={[SY + 0.55, 0.0, -0.75]} body="#e9eef4" skin="#c68a5e" glasses coat="labcoat" mood={f > 870 ? "sly" : "neutral"} blinkT={blink(f, 22)} look={[-2, 6]} headTurn={-10} armL={50} elbowL={-50} />
    </group>
  );
};

// ---------- the robber (purple hoodie, red beanie) ----------
const LEMON = <Ink geo={G.sphere} map={P.lemon()} scale={[0.09, 0.07, 0.07]} t={0.012} />;

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const pose = camAt(f, CAMS);
  const set = f < 260 || f >= 968 ? "street" : f < 328 ? "bank" : f < 616 ? "kitchen" : f < 813 ? "house" : "study";
  const walk = smoother(ramp(f, 4, 150));
  const robber = {
    street: { pos: [ST + lerp(-2.6, 0.05, walk), 0, lerp(-1.6, -4.6, walk)] as [number, number, number], yaw: f >= 968 ? 0 : f < 150 ? Math.PI - 0.6 + walk * 0.6 : 0 },
  };
  const R = (props: Partial<React.ComponentProps<typeof Bean>> & { position: [number, number, number] }) =>
    <Bean body="#6a3fa0" skin="#f0c49c" hat="#c0393a" blinkT={blink(f, 1)} {...props} />;
  return (
    <>
      <RendererSetup exposure={set === "house" ? 1.15 : 1.05} />
      <CameraRig pose={pose} shake={kick(f, [199, 227, 362, 573, 640, 652, 782], 0.02)} />
      <color attach="background" args={[set === "house" || set === "kitchen" ? "#141a4a" : "#8fbfe8"]} />
      {set === "street" && <>
        <hemisphereLight args={["#bfe0ff", "#4a8a3a", 0.9]} />
        <directionalLight position={[ST + 6, 10, 4]} intensity={2.4} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}
          shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
        <Street f={f} />
        {f < 968
          ? <R position={robber.street.pos} yaw={robber.street.yaw} walk={walk > 0 && walk < 1 ? f * 0.3 : 0} mood={f < 188 ? "smug" : f < 225 ? "happy" : "smug"} look={f >= 188 ? [0, 0] : [0, -2]} headTurn={f >= 188 ? 0 : 0} />
          : <R position={[ST + 0.05, 0, -4.6]} yaw={0} mood={f < 1010 ? "sly" : "smug"} look={[0, 0]} headTilt={-5} armR={120} elbowR={-95} holdR={LEMON} />}
      </>}
      {set === "bank" && <>
        <hemisphereLight args={["#fff0d8", "#7a6a5a", 0.9]} />
        <directionalLight position={[BK + 3, 6, 4]} intensity={1.8} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <pointLight position={[BK, 3.2, 0.6]} intensity={4} distance={8} decay={2} color="#ffe2b0" />
        <BankInside />
        <R position={[BK, 0, 0.2]} yaw={0.75} mood="happy" look={[6, -8]} headTurn={10} armR={f > 268 ? 160 + Math.sin(f * 0.5) * 14 : 20} elbowR={-10} />
      </>}
      {set === "kitchen" && <>
        <hemisphereLight args={["#ffd8a8", "#3a2a4a", 0.7]} />
        <pointLight position={[KI + 0.3, 2.8, 0.1]} intensity={8} distance={9} decay={2} color="#ffc890" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.001} />
        <pointLight position={[KI + 0.8, 1.3, -0.3]} intensity={1.6} distance={2} decay={2} color="#ffb060" />
        <Kitchen f={f} />
        {(f < 458 || f >= 558) && <R position={[KI - 0.4, 0, 0.4]} yaw={0.45} mood={f < 394 ? "sly" : f < 558 ? "happy" : "smug"} look={[0, 0]}
          armR={f >= 394 && f < 458 ? 100 : f >= 558 ? 140 : 15} elbowR={f >= 394 && f < 458 ? -20 : f >= 558 ? -40 : 0}
          faceR={f >= 394 && f < 458 ? <group position={[0.2 + Math.cos(f * 0.4) * 0.04, -0.1 + Math.sin(f * 0.4) * 0.05, 0.3]}>{LEMON}<Ink geo={G.sphere} color="#141118" position={[0.06, -0.04, -0.02]} scale={0.045} t={0.006} /></group> : undefined}
          armL={f >= 558 ? 30 : 10} />}
        <pointLight position={[KI - 0.1, 1.6, 1.8]} intensity={2.2} distance={4} decay={2} color="#ffe2c0" />
        {f >= 571 && <Glow position={[KI - 0.1, 1.9, 0.6]} size={0.45 * smoother(ramp(f, 571, 580))} opacity={0.9} color="#fff6c8" />}
      </>}
      {set === "house" && <>
        <hemisphereLight args={["#5a6ad0", "#14183a", 0.75]} />
        <directionalLight position={[HO - 4, 7, -6]} intensity={1.4} color="#9fb2ff" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}
          shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
        <pointLight position={[HO + 0.85, 2.2, 0.6]} intensity={5} distance={6} decay={2} color="#ffc27a" />
        <pointLight position={[HO, 1.6, 2.6]} intensity={2.2} distance={4} decay={2} color="#ffd9b8" />
        <House f={f} />
        {/* officer: walks up and knocks, then holds up the tape on a TV */}
        <Bean position={[HO + lerp(1.8, 0.75, smoother(ramp(f, 616, 640))), 0, lerp(2.4, 1.15, smoother(ramp(f, 616, 640)))]} yaw={-0.6} body="#24346e" skin="#c68a5e" hat="#1a254e" coat="uniform"
          mood={f > 730 ? "sly" : "neutral"} blinkT={blink(f, 31)} walk={f < 640 ? f * 0.3 : 0}
          armR={f >= 636 && f < 660 ? 90 + Math.sin(f * 0.9) * 10 : f >= 690 ? 95 : 10} elbowR={f >= 690 ? -40 : 0} armL={f >= 690 ? 95 : 10} elbowL={f >= 690 ? -40 : 0}
          holdR={f >= 690 ? <group position={[-0.16, 0.15, 0.12]}><TV on={smoother(ramp(f, 694, 704))} /></group> : undefined} />
        {f >= 650 && <R position={[HO - 0.05, 0, 0.25]} yaw={0.25} mood={f < 700 ? "neutral" : f < 776 ? "shocked" : "confused"} look={[8, 0]}
          armR={f >= 776 ? 120 : 10} elbowR={f >= 776 ? -95 : 0} holdR={f >= 776 ? LEMON : undefined} />}
      </>}
      {set === "study" && <>
        <hemisphereLight args={["#fff0d8", "#4a3a2a", 0.85]} />
        <directionalLight position={[SY + 2, 5, 4]} intensity={1.6} color="#ffe8c8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <pointLight position={[SY - 0.9, 1.4, 0.2]} intensity={2.5} distance={3} decay={2} color="#ffd08a" />
        <Study f={f} />
      </>}
    </>
  );
};

export const LemonJuice: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 6), ramp(f, FILM_FRAMES - 12, FILM_FRAMES - 1));
  return (
    <AbsoluteFill style={{ backgroundColor: "#141a4a" }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/lemon-juice/narration.wav")} voiceEnd={VOICE_END} music="music_curious" musicLen={FILM_FRAMES} amb="amb_city_night" ambVol={0.3} sfx={SFX} />
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Scene />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(5,7,13,0) 60%, rgba(5,7,13,0.45) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(rgba(5,7,13,0) 70%, rgba(5,7,13,0.35) 85%, rgba(5,7,13,0.45) 100%)" }} />
      <Captions f={f} words={WORDS} chunks={CHUNKS} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};
