import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../../videos/bridge/ink";
import { LensBlur } from "../../videos/bridge/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../../videos/bridge/grade";
import { Captions, Sfx, Soundtrack } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";
import { Char2D } from "./chars_toon";
import { blink, CamKey, camAt, CameraRig, canvasTex, G, Glow, Ink, kick, lerp, P, ramp, RendererSetup, smoother } from "./kit3d";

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
  // street + bank, day — always on the robber or the bank
  { f: 0, pose: { pos: [ST + 1.6, 1.1, 3.2], look: [ST - 1.5, 1.3, -2.8], fov: 64, roll: -2 } },
  { f: 34, dur: 26, pose: { pos: [ST + 1.0, 1.2, 1.6], look: [ST - 1.2, 1.2, -3.0], fov: 56 } },
  { f: 78, dur: 20, pose: { pos: [ST + 0.3, 1.3, 0.4], look: [ST - 0.6, 1.25, -3.8], fov: 52, roll: 2 } },
  { f: 97, dur: 30, pose: { pos: [ST + 0.5, 2.6, 2.6], look: [ST, 2.2, -5.5], fov: 62 } },                 // two banks
  { f: 150, dur: 16, pose: { pos: [ST - 1.5, 0.6, 3.5], look: [ST + 1.5, 4, -8], fov: 70 } },              // broad daylight: him + the sun
  { f: 187, dur: 1, pose: { pos: [ST + 0.1, 1.33, -2.9], look: [ST + 0.05, 1.3, -4.6], fov: 50 } },        // no mask
  { f: 197, dur: 6, ease: "out", pose: { pos: [ST + 0.1, 1.33, -3.05], look: [ST + 0.05, 1.3, -4.6], fov: 48 } },
  { f: 225, dur: 20, pose: { pos: [ST - 0.5, 1.4, -3.0], look: [ST + 0.05, 1.3, -4.6], fov: 50, roll: 3 } }, // no disguise
  // bank interior: the security camera's view of him
  { f: 259, dur: 1, pose: { pos: [BK + 2.3, 2.7, 2.4], look: [BK, 1.1, 0.2], fov: 56, roll: -4 } },
  { f: 270, dur: 30, pose: { pos: [BK + 1.9, 2.4, 2.0], look: [BK, 1.2, 0.2], fov: 52, roll: -4 } },
  // kitchen, night
  { f: 327, dur: 1, pose: { pos: [KI + 0.8, 1.45, 2.2], look: [KI - 0.1, 1.05, -0.1], fov: 55 } },         // his secret: him + lemons
  { f: 358, dur: 8, ease: "out", pose: { pos: [KI + 0.1, 1.35, 1.9], look: [KI - 0.35, 1.25, 0.4], fov: 48 } }, // holds up the lemon
  { f: 394, dur: 1, pose: { pos: [KI - 0.2, 1.35, 1.75], look: [KI - 0.4, 1.3, 0.4], fov: 46 } },          // rubs it on his face
  { f: 420, dur: 26, pose: { pos: [KI - 0.35, 1.35, 1.55], look: [KI - 0.4, 1.3, 0.4], fov: 44 } },
  { f: 458, dur: 1, pose: { pos: [KI + 0.62, 1.4, 0.25], look: [KI + 0.68, 0.94, -0.4], fov: 54 } },       // paper + candle
  { f: 494, dur: 30, pose: { pos: [KI + 0.63, 1.3, 0.1], look: [KI + 0.68, 0.94, -0.4], fov: 50 } },
  { f: 558, dur: 1, pose: { pos: [KI - 0.1, 1.3, 2.3], look: [KI - 0.4, 1.2, 0.4], fov: 50, roll: -3 } },   // proud
  { f: 571, dur: 8, ease: "out", pose: { pos: [KI - 0.2, 1.3, 2.0], look: [KI - 0.4, 1.2, 0.4], fov: 48 } },
  // house, night
  { f: 615, dur: 1, pose: { pos: [HO + 2.4, 1.3, 4.6], look: [HO + 0.4, 1.2, 0.8], fov: 58, roll: 3 } },
  { f: 630, dur: 40, pose: { pos: [HO + 1.8, 1.35, 3.8], look: [HO + 0.4, 1.2, 0.8], fov: 56 } },
  { f: 688, dur: 18, pose: { pos: [HO + 0.3, 1.25, 3.2], look: [HO + 0.4, 1.0, 0.7], fov: 60 } },        // the tape
  { f: 730, dur: 20, pose: { pos: [HO + 0.2, 1.25, 2.9], look: [HO + 0.35, 1.0, 0.7], fov: 57 } },
  { f: 767, dur: 1, pose: { pos: [HO + 0.0, 1.3, 1.75], look: [HO - 0.05, 1.15, 0.25], fov: 56, roll: 3 } }, // "but I wore the juice"
  // study
  { f: 812, dur: 1, pose: { pos: [SY + 1.4, 1.5, 3.2], look: [SY, 1.2, -0.5], fov: 56 } },
  { f: 850, dur: 40, pose: { pos: [SY + 0.4, 1.4, 2.2], look: [SY, 1.05, -0.3], fov: 50 } },
  { f: 905, dur: 22, pose: { pos: [SY + 0.1, 1.75, 2.7], look: [SY + 0.1, 1.6, -1.2], fov: 56 } },          // the curve on the board
  // ending
  { f: 967, dur: 1, pose: { pos: [ST + 0.1, 1.33, -2.6], look: [ST + 0.05, 1.25, -4.6], fov: 52 } },
  { f: 1010, dur: 60, pose: { pos: [ST + 0.08, 1.33, -2.95], look: [ST + 0.05, 1.25, -4.6], fov: 50 } },
];

// ---------- template post chain (cartoon-3d-short Bridge.tsx): ink -> lens blur -> bloom -> neutral tone map -> grade ----------
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const POST_ON = { ink: true, lens: true, bloom: true, ...((getInputProps() as any).post ?? {}) };
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
const Post: React.FC<{ look: [number, number, number]; fov: number }> = ({ look, fov }) => {
  const { gl, scene, camera, advance } = useThree();
  // the composer subscribes after the first advance, so a tab's first frame would come out empty: render once more
  const [hold] = useState(() => delayRender("post chain ready"));
  useEffect(() => { requestAnimationFrame(() => { advance(performance.now()); requestAnimationFrame(() => continueRender(hold)); }); }, [advance, hold]);
  const fx = useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.outputColorSpace = THREE.SRGBColorSpace;
    return { ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
      tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day) };
  }, [gl, scene, camera]);
  noInkFallback(scene);
  camera.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, fpt.set(...look).sub(camera.position).dot(fwd));
  fx.lens.cInf = fov <= 50 ? 12 : fov <= 56 ? 8 : 0; // close-ups / mediums blur the background, wides stay sharp
  gradeFor(fx.grade, "day");
  return (
    <EffectComposer multisampling={4}>
      {POST_ON.ink ? <primitive object={fx.ink} dispose={null} /> : <></>}
      {POST_ON.lens ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {POST_ON.lens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      {POST_ON.bloom ? <primitive object={fx.bloom} dispose={null} /> : <></>}
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  );
};

// ---------- sim-game textures: soft painted walls, light pine wood, white stone corners ----------
const WALL = (c: string) => canvasTex("wall" + c, 512, 512, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { const y = i * (h / 10); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(0, y + 3, w, 8); g.fillStyle = "rgba(20,40,40,0.16)"; g.fillRect(0, y + h / 10 - 3, w, 3); } }, [2, 2]);
const PINE = () => canvasTex("pine", 512, 512, (g, w, h) => { const n = 8; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? "#ead3a2" : "#e2c892"; g.fillRect(0, i * (h / n), w, h / n); g.strokeStyle = "rgba(150,100,50,0.28)"; g.lineWidth = 2; for (let k = 0; k < 4; k++) { const y = i * (h / n) + 8 + k * 14; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin((x + i * 50 + k * 17) * 0.03) * 3); g.stroke(); } g.fillStyle = "rgba(90,55,25,0.45)"; g.fillRect(0, (i + 1) * (h / n) - 3, w, 3); } }, [2, 2]);
const Corners: React.FC<{ x: number; z: number; h: number; w: number }> = ({ x, z, h, w }) => (
  <>{[-1, 1].map((s) => Array.from({ length: Math.floor(h / 0.42) }, (_, i) => (
    <Ink key={s + "_" + i} geo={G.box} color="#f4f1ea" position={[x + s * (w / 2 - (i % 2 ? 0.16 : 0.2)), 0.21 + i * 0.42, z]} scale={[i % 2 ? 0.34 : 0.44, 0.38, 0.12]} t={0.012} />)))}</>
);
const Townhouse: React.FC<{ position: [number, number, number]; c: string; roof: string; rot?: number }> = ({ position, c, roof, rot = 0 }) => (
  <group position={position} rotation={[0, rot, 0]}>
    <Ink geo={G.box} map={WALL(c)} position={[0, 1.6, 0]} scale={[3, 3.2, 2.6]} />
    <mesh position={[0, 3.9, 0]} rotation={[0, Math.PI / 4, 0]} scale={[2.4, 1.4, 2.2]}><coneGeometry args={[1, 1, 4]} /><meshToonMaterial color={roof} /></mesh>
    <Corners x={0} z={1.32} h={3.2} w={3} />
    {[-0.7, 0.7].map((x) => <group key={x}><Ink geo={G.box} color="#f4f1ea" position={[x, 2.2, 1.31]} scale={[0.7, 0.8, 0.06]} t={0.01} /><Ink geo={G.box} color="#6aa8d8" position={[x, 2.2, 1.34]} scale={[0.52, 0.62, 0.04]} t={0} /><Ink geo={G.box} color="#d8443a" position={[x, 1.75, 1.42]} scale={[0.72, 0.14, 0.2]} t={0.01} /></group>)}
    <Ink geo={G.box} color="#9a6a3a" position={[0, 0.7, 1.31]} scale={[0.8, 1.4, 0.06]} t={0.01} />
  </group>
);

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
    <Ink geo={G.box} map={WALL("#3fb3b0")} position={[ST, 2.6, -6.2]} scale={[9, 5.2, 1.2]} />
    <group position={[0, 0, 0]}><Corners x={ST} z={-5.56} h={5.2} w={9.1} /></group>
    <Townhouse position={[ST - 8.5, 0, -7]} c="#8fd3b0" roof="#d85a3a" rot={0.4} /><Townhouse position={[ST + 8.5, 0, -7.5]} c="#f29a7a" roof="#3a7ac0" rot={-0.4} /><Townhouse position={[ST - 13, 0, -12]} c="#f2d27a" roof="#4a9a5a" rot={0.3} />
    <Ink geo={G.box} color="#e9e1cf" position={[ST, 5.3, -5.5]} scale={[9.4, 0.5, 0.4]} />
    {[-2.4, -1.2, 1.2, 2.4].map((x) => <Ink key={x} geo={G.cyl} color="#ead3a2" position={[ST + x, 2.0, -5.35]} scale={[0.22, 4.0, 0.22]} />)}
    {[0, 1, 2].map((k) => <Ink key={k} geo={G.box} color="#d8d0c0" position={[ST, 0.08 + k * 0.12, -5.0 + k * 0.25]} scale={[3.4 - k * 0.4, 0.14, 0.6]} t={0.014} />)}
    <Ink geo={G.box} color="#3a2a22" position={[ST, 1.3, -5.55]} scale={[1.4, 2.4, 0.1]} />
    <Ink geo={G.box} color="#9fd2e8" emissive="#9fd2e8" ei={0.15} position={[ST, 1.55, -5.48]} scale={[1.0, 1.3, 0.04]} t={0.012} />
    <Ink geo={G.box} color="#b98a52" position={[ST, 3.4, -5.5]} scale={[2.6, 0.7, 0.1]} />
    <mesh position={[ST, 3.4, -5.44]}><planeGeometry args={[2.3, 0.5]} /><meshBasicMaterial map={canvasTex("banksign", 512, 112, (g, w, h) => { g.fillStyle = "#e2c48e"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(150,100,50,0.25)"; for (let y = 10; y < h; y += 26) g.fillRect(0, y, w, 3); g.fillStyle = "#5a3418"; g.font = "800 84px InterLocal, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BANK", w / 2, h / 2 + 4); })} toneMapped={false} /></mesh>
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
const BankInside: React.FC<{ cam: [number, number, number] }> = ({ cam }) => (
  <group>
    <Ink geo={G.box} map={PINE()} position={[BK, -0.05, 0]} scale={[8, 0.1, 8]} t={0} />
    <Ink geo={G.box} map={WALL("#5fc4c0")} position={[BK, 2, -2.6]} scale={[8, 4, 0.2]} t={0.02} />
    <Ink geo={G.box} map={WALL("#4fb0ac")} position={[BK + 3.2, 2, 0]} scale={[0.2, 4, 8]} t={0.02} />
    <Ink geo={G.box} map={WALL("#4fb0ac")} position={[BK - 3.2, 2, 0]} scale={[0.2, 4, 8]} t={0.02} />
    <Ink geo={G.box} color="#d9b47a" position={[BK - 0.4, 0.55, -1.6]} scale={[4.2, 1.1, 0.7]} />
    <Ink geo={G.box} color="#e9e1cf" position={[BK - 0.4, 1.12, -1.6]} scale={[4.3, 0.06, 0.8]} t={0.014} />
    {[-1.8, -0.4, 1.0].map((x) => <Ink key={x} geo={G.box} color="#9fd2e8" position={[BK + x, 1.6, -1.6]} scale={[1.1, 0.9, 0.04]} t={0.014} />)}
    {/* a clerk behind the glass, hands up */}
    <Char2D cam={cam} position={[BK - 0.4, 0.0, -2.15]} body="#3a6a8a" skin="#c68a5e" mood="shocked" armL={160} armR={160} tint="#fff6ea" />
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
      <Ink geo={G.box} map={PINE()} position={[KI, 1.8, -1.6]} scale={[7, 3.6, 0.2]} t={0.02} />
      <Ink geo={G.box} map={PINE()} position={[KI - 2.6, 1.8, 0]} scale={[0.2, 3.6, 7]} t={0.02} />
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
      <Sky x={HO} />
      <Ink geo={G.box} map={P.grass()} position={[HO, -0.05, 2]} scale={[30, 0.1, 30]} t={0} />
      <Ink geo={G.box} map={WALL("#8fd3b0")} position={[HO, 2.2, -0.6]} scale={[9, 4.4, 1]} />
      <Corners x={HO} z={-0.06} h={4.4} w={9.1} />
      <Ink geo={G.box} map={PINE()} position={[HO, 0.16, 0.9]} scale={[4.2, 0.12, 2.0]} t={0.012} />
      <Townhouse position={[HO - 7.5, 0, -3]} c="#f29a7a" roof="#3a7ac0" rot={0.5} /><Townhouse position={[HO + 8, 0, -3.5]} c="#3fb3b0" roof="#d85a3a" rot={-0.5} />
      <Ink geo={G.box} color="#e9e6f0" position={[HO, 1.1, -0.06]} scale={[1.2, 2.2, 0.08]} />
      <Ink geo={G.box} color="#7a4e30" position={[HO, 1.05, -0.02]} scale={[1.0, 2.05, 0.06]} t={0.012} />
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
const Study: React.FC<{ f: number; cam: [number, number, number] }> = ({ f, cam }) => {
  const curve = smoother(ramp(f, 905, 960));
  const steps = Math.round(curve * 12);
  return (
    <group>
      <Ink geo={G.box} map={P.tiles("#8a5a3a", "#7a4e32")} position={[SY, -0.05, 0]} scale={[7, 0.1, 7]} t={0} />
      <Ink geo={G.box} map={WALL("#9fd0b8")} position={[SY, 1.8, -2.1]} scale={[7, 3.6, 0.2]} t={0.02} />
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
      <Char2D cam={cam} position={[SY - 0.45, 0.0, -0.75]} body="#f4f2ec" glasses coat="labcoat" mood={f > 905 ? "happy" : "neutral"} blink={blink(f, 21)} look={f > 905 ? [4, -6] : [3, 6]} armR={f > 905 ? 150 : 10} elbowR={f > 905 ? -15 : 0} tint="#fff2e0" />
      <Char2D cam={cam} position={[SY + 0.55, 0.0, -0.75]} body="#e9eef4" skin="#c68a5e" glasses coat="labcoat" mood={f > 870 ? "sly" : "neutral"} blink={blink(f, 22)} look={[-3, 6]} tint="#fff2e0" />
    </group>
  );
};

// ---------- the robber (purple hoodie, red beanie) ----------
const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const pose = camAt(f, CAMS);
  const cam = pose.pos as [number, number, number];
  const set = f < 260 || f >= 968 ? "street" : f < 328 ? "bank" : f < 616 ? "kitchen" : f < 813 ? "house" : "study";
  const walk = smoother(ramp(f, 4, 150));
  const R = (props: Partial<React.ComponentProps<typeof Char2D>> & { position: [number, number, number] }) =>
    <Char2D cam={cam} body="#6a3fa0" hat={{ kind: "beanie", color: "#c0393a" }} blink={blink(f, 1)} {...props} />;
  const UP = { armR: 30, elbowR: 120, hold: "lemon" as const };
  return (
    <>
      <Post look={pose.look as [number, number, number]} fov={pose.fov} />
      <CameraRig pose={pose} shake={kick(f, [199, 227, 362, 573, 640, 652, 782], 0.02)} />
      <color attach="background" args={[set === "kitchen" ? "#141a4a" : "#8fbfe8"]} />
      {set === "street" && <>
        <hemisphereLight args={["#bfe0ff", "#4a8a3a", 0.9]} />
        <directionalLight position={[ST + 6, 10, 4]} intensity={2.4} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}
          shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
        <Street f={f} />
        {f < 968
          ? <R position={[ST + lerp(-2.6, 0.05, walk), 0, lerp(-1.6, -4.6, walk)]} walk={walk > 0 && walk < 1 ? f * 0.3 : 0} mood={f < 188 ? "smug" : f < 225 ? "happy" : "smug"} pose={f >= 150 ? "hips" : undefined} />
          : <R position={[ST + 0.05, 0, -4.6]} mood={f < 1010 ? "sly" : "smug"} {...UP} />}
      </>}
      {set === "bank" && <>
        <hemisphereLight args={["#fff0d8", "#7a6a5a", 0.9]} />
        <directionalLight position={[BK + 3, 6, 4]} intensity={1.8} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <pointLight position={[BK, 3.2, 0.6]} intensity={4} distance={8} decay={2} color="#ffe2b0" />
        <BankInside cam={cam} />
        <R position={[BK, 0, 0.2]} t={f} mood="happy" look={[6, -8]} armR={f > 268 ? 150 + Math.sin(f * 0.5) * 12 : 8} elbowR={-10} tint="#fff6ea" />
      </>}
      {set === "kitchen" && <>
        <hemisphereLight args={["#ffd8a8", "#3a2a4a", 0.7]} />
        <pointLight position={[KI + 0.3, 2.8, 0.1]} intensity={8} distance={9} decay={2} color="#ffc890" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.001} />
        <pointLight position={[KI + 0.8, 1.3, -0.3]} intensity={1.6} distance={2} decay={2} color="#ffb060" />
        <Kitchen f={f} />
        {(f < 458 || f >= 558) && <R position={[KI - 0.4, 0, 0.4]} tint="#ffeedd"
          mood={f < 358 ? "sly" : f < 394 ? "smug" : f < 458 ? "happy" : "smug"} look={f < 358 ? [6, 4] : [0, 0]}
          {...(f >= 358 && f < 394 ? UP : f >= 394 && f < 458 ? { hold: "lemonFace" as const, holdT: f } : f >= 558 ? { armR: 150, elbowR: 25, armL: 20 } : {})} />}
        {f >= 571 && <Glow position={[KI - 0.4, 1.95, 0.45]} size={0.5 * smoother(ramp(f, 571, 580))} opacity={0.8} color="#fff6c8" />}
      </>}
      {set === "house" && <>
        <hemisphereLight args={["#bfe0ff", "#4a8a3a", 0.9]} />
        <directionalLight position={[HO + 5, 9, 6]} intensity={2.2} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}
          shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
        <pointLight position={[HO + 0.85, 2.2, 0.6]} intensity={5} distance={6} decay={2} color="#ffc27a" />
        <House f={f} />
        <Char2D cam={cam} position={[HO + lerp(0.6, 0.75, smoother(ramp(f, 616, 640))), 0, lerp(3.0, 1.15, smoother(ramp(f, 616, 640)))]} body="#24346e" skin="#c68a5e"
          hat={{ kind: "cap", color: "#1a254e" }} coat="uniform" t={f} tint="#dfe2fa" mood={f > 730 ? "sly" : "neutral"} blink={blink(f, 31)} look={[-8, 0]} walk={f < 640 ? f * 0.3 : 0}
          {...(f >= 690 ? { armR: 5, elbowR: 30, armL: 5, elbowL: 30, hold: "tv" as const, tvOn: smoother(ramp(f, 694, 704)) } : f >= 640 && f < 662 ? { armR: 100 + Math.sin(f * 0.9) * 10, elbowR: 30 } : {})} />
        <R position={[HO - 0.05, 0, 0.25]} tint="#e4e6fa" mood={f < 700 ? "neutral" : f < 776 ? "shocked" : "confused"} look={[8, 0]} {...(f >= 776 ? UP : {})} />
      </>}
      {set === "study" && <>
        <hemisphereLight args={["#fff0d8", "#4a3a2a", 0.85]} />
        <directionalLight position={[SY + 2, 5, 4]} intensity={1.6} color="#ffe8c8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03} />
        <pointLight position={[SY - 0.9, 1.4, 0.2]} intensity={2.5} distance={3} decay={2} color="#ffd08a" />
        <Study f={f} cam={cam} />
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
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, preserveDrawingBuffer: true }}>
        <Scene />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(5,7,13,0) 60%, rgba(5,7,13,0.45) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(rgba(5,7,13,0) 70%, rgba(5,7,13,0.35) 85%, rgba(5,7,13,0.45) 100%)" }} />
      {f >= 260 && f < 328 && <div style={{ position: "absolute", top: 150, left: 80, display: "flex", alignItems: "center", gap: 18, fontFamily: "InterLocal", fontWeight: 800, fontSize: 64, color: "#fff", textShadow: "0 0 8px #000" }}>
        <div style={{ width: 44, height: 44, borderRadius: 22, background: "#e8322a", opacity: 0.55 + 0.45 * Math.cos((f / 30) * Math.PI * 2) }} />REC</div>}
      {!(getInputProps() as any).noCaps && <Captions f={f} words={WORDS} chunks={CHUNKS} />}
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};
