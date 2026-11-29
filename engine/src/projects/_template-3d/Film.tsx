import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Captions, Sfx, Soundtrack } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";
import { blink, CamKey, camAt, CameraRig, Character, G, Inked, kick, lerp, Painted, ramp, RendererSetup, smoother, toon } from "./kit3d";

// "The Last Door" — 3D PILOT (first ~13 s), 9:16. A dark room filling with water; a wall timer counts down from 0:60;
// three doors: red handle, blue handle, no handle at all. Night = luminous blue (not black) + one warm practical bulb;
// moonlight from a high window as the back/rim light. Camera beats every ~1 s (push, crane, macro, whip, dolly), never still.
// Key frames: sixty f26 · escape f64 · water f109 · three doors f148–176 · red handle f210 · blue handle f264 · The last f302 · no handle at all f347–371.

export const FILM_FRAMES = VOICE_END + 32; // ~403
const DOORS = [-1.8, 0, 1.8];
const BACK = -3;

export const SFX: Sfx[] = [
  ...Array.from({ length: 13 }, (_, i) => [8 + i * 30, "sfx_tick", 0.22] as [number, string, number]),
  [140, "sfx_whoosh", 0.3], [204, "sfx_whoosh", 0.18], [258, "sfx_whoosh", 0.18], [296, "sfx_whoosh", 0.22], [362, "sfx_thud", 0.4],
];

const CAMS: CamKey[] = [
  { f: 0, pose: { pos: [0.05, 1.0, 3.3], look: [0, 1.65, 0], fov: 58 } },
  { f: 22, dur: 18, pose: { pos: [0.05, 1.08, 2.65], look: [0, 1.75, 0], fov: 52 } },                 // push on "sixty"
  { f: 58, dur: 26, pose: { pos: [1.7, 2.65, 3.3], look: [0, 0.85, 0], fov: 62, roll: -3 } },        // crane up: the room, the water
  { f: 100, dur: 20, pose: { pos: [1.0, 0.42, 2.0], look: [0, 0.75, 0.5], fov: 62, roll: 4 } },      // macro: down at the water line
  { f: 138, dur: 14, ease: "out", pose: { pos: [0, 1.7, 3.9], look: [0, 1.3, BACK], fov: 66 } },      // whip to the three doors
  { f: 203, dur: 19, pose: { pos: [-1.2, 1.25, -1.2], look: [-1.5, 1.08, BACK], fov: 48, roll: -3 } }, // red handle
  { f: 256, dur: 20, pose: { pos: [0.6, 1.25, -1.2], look: [0.3, 1.08, BACK], fov: 48, roll: 3 } },  // blue handle
  { f: 296, dur: 26, pose: { pos: [1.8, 1.35, -0.4], look: [1.8, 1.2, BACK], fov: 56 } },              // the last door (slower)
  { f: 342, dur: 22, pose: { pos: [1.8, 1.2, -0.95], look: [1.8, 1.1, BACK], fov: 50 } },            // push: no handle at all
];

// ---------- set ----------
const Room: React.FC<{ f: number; water: number; flick: number }> = ({ f, water, flick }) => {
  const secs = Math.max(0, 60 - Math.floor(f / 30));
  return (
    <group>
      {/* floor, walls, ceiling */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[7, 7]} /><primitive object={toon("#3a3f5e")} attach="material" /></mesh>
      <mesh position={[0, 1.7, BACK]} receiveShadow><planeGeometry args={[7, 3.4]} /><primitive object={toon("#4a5482")} attach="material" /></mesh>
      <mesh position={[-3.4, 1.7, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[7, 3.4]} /><primitive object={toon("#3f4874")} attach="material" /></mesh>
      <mesh position={[3.4, 1.7, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[7, 3.4]} /><primitive object={toon("#3f4874")} attach="material" /></mesh>
      <mesh position={[0, 3.4, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[7, 7]} /><primitive object={toon("#262b48")} attach="material" /></mesh>
      {/* wall panel lines + skirting (≥ 1 cm proud, no z-fight) */}
      {[-2.7, -0.9, 0.9, 2.7].map((x) => <mesh key={x} position={[x, 1.7, BACK + 0.012]}><boxGeometry args={[0.04, 3.4, 0.02]} /><primitive object={toon("#3c4570")} attach="material" /></mesh>)}
      <Inked geo={G.box} color="#2f3556" position={[0, 0.06, BACK + 0.04]} scale={[7, 0.12, 0.06]} t={0.01} />
      {/* high window: moonlight source (cool, emissive) */}
      <Inked geo={G.box} color="#9fb8ff" emissive="#9fb8ff" ei={0.9} position={[-2.6, 2.75, BACK + 0.02]} scale={[0.9, 0.5, 0.04]} t={0.012} />
      {[-2.6].map((x) => <mesh key={x} position={[x, 2.75, BACK + 0.05]}><boxGeometry args={[0.04, 0.5, 0.02]} /><meshBasicMaterial color="#1b1a2a" /></mesh>)}
      {/* doors: frame, panel, handle (red / blue / none) */}
      {DOORS.map((x, i) => (
        <group key={x} position={[x, 0, BACK + 0.06]}>
          <Inked geo={G.box} color="#2a2236" position={[0, 1.1, 0]} scale={[1.18, 2.3, 0.1]} t={0.014} />
          <Inked geo={G.box} color={["#6a4a3c", "#5a4a40", "#4a4048"][i]} position={[0, 1.05, 0.05]} scale={[0.98, 2.08, 0.06]} t={0.012} />
          <Inked geo={G.box} color={["#7a5646", "#6a5648", "#58505a"][i]} position={[0, 1.45, 0.085]} scale={[0.7, 0.75, 0.02]} t={0.008} />
          <Inked geo={G.box} color={["#7a5646", "#6a5648", "#58505a"][i]} position={[0, 0.55, 0.085]} scale={[0.7, 0.6, 0.02]} t={0.008} />
          {i < 2 && <group position={[0.36, 1.05, 0.12]}>
            <Inked geo={G.cyl} color="#2a2236" rotation={[Math.PI / 2, 0, 0]} scale={[0.03, 0.08, 0.03]} t={0.006} />
            <Inked geo={G.sphere} color={i === 0 ? "#e0453c" : "#3a7be0"} emissive={i === 0 ? "#e0453c" : "#3a7be0"} ei={0.25} position={[0, 0, 0.06]} scale={0.055} t={0.008} />
          </group>}
        </group>
      ))}
      {/* the countdown above the middle door (in-scene text, unlit) */}
      <Inked geo={G.box} color="#17151d" position={[0, 2.72, BACK + 0.05]} scale={[0.95, 0.42, 0.08]} t={0.012} />
      <Painted text={`0:${String(secs).padStart(2, "0")}`} w={0.82} h={0.32} position={[0, 2.72, BACK + 0.095]} fg="#ff5a4a" bg="#0b0a10" glow={f % 30 < 24 ? 1 : 0.55} />
      {/* bulb on a cord (warm practical) */}
      <mesh position={[0.4, 3.05, 0.4]}><cylinderGeometry args={[0.006, 0.006, 0.7]} /><meshBasicMaterial color="#1b1a2a" /></mesh>
      <mesh position={[0.4, 2.68, 0.4]}><sphereGeometry args={[0.08, 20, 16]} /><meshBasicMaterial color={new THREE.Color(1.6 * flick, 1.25 * flick, 0.75 * flick)} toneMapped={false} /></mesh>
      {/* props: a floating crate and a bucket for scale (≥ 12 props rule is for the full film) */}
      <Inked geo={G.box} color="#7a5a3a" position={[-1.6, water - 0.08 + Math.sin(f * 0.06) * 0.02, 0.4]} rotation={[0.05, 0.5 + Math.sin(f * 0.03) * 0.05, 0.04]} scale={[0.45, 0.3, 0.45]} t={0.012} />
      <Inked geo={G.cyl} color="#8a8f9c" position={[2.2, 0.2, 1.2]} scale={[0.2, 0.4, 0.2]} t={0.01} />
    </group>
  );
};

// water surface: a plane with deterministic ripples (pure function of frame)
const Water: React.FC<{ f: number; y: number }> = ({ f, y }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(7, 7, 70, 70), []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getY(i);
    pos.setZ(i, Math.sin(x * 3.1 + f * 0.11) * 0.012 + Math.sin(z * 2.3 - f * 0.08) * 0.01 + Math.sin((x + z) * 6 + f * 0.2) * 0.004);
  }
  pos.needsUpdate = true; geo.computeVertexNormals();
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
      <meshPhysicalMaterial color="#3d8fd6" transparent opacity={0.72} roughness={0.15} metalness={0} clearcoat={1} clearcoatRoughness={0.1} />
    </mesh>
  );
};

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const water = lerp(0.18, 0.62, smoother(f / FILM_FRAMES));
  const flick = 1 - 0.6 * Math.sin(Math.PI * ramp(f, 294, 316)); // one slow dim (no strobing: periodic light changes ≤ 2 Hz)
  const pose = camAt(f, CAMS);
  // hero: faces us in the hook, turns to the doors on "three doors"
  const turn = smoother(ramp(f, 128, 150));
  return (
    <>
      <RendererSetup exposure={1.1} />
      <CameraRig pose={pose} shake={kick(f, [362], 0.025)} />
      <color attach="background" args={["#141a3a"]} />
      <fogExp2 attach="fog" args={["#1c2350", 0.03]} />
      <hemisphereLight args={["#5a6ad0", "#141a3a", 0.9]} />
      <directionalLight position={[-2.6, 4.5, -4]} intensity={1.9} color="#9fb2ff" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.025}
        shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <pointLight position={[0.4, 2.6, 0.4]} intensity={9 * flick} distance={9} decay={2} color="#ffc27a" />
      <pointLight position={[0, 2.4, BACK + 0.6]} intensity={0.9} distance={3} decay={2} color="#ff6a5a" />
      <Room f={f} water={water} flick={flick} />
      <Water f={f} y={water} />
      <Character position={[0.15, 0, 0.6]} yaw={lerp(0.25, Math.PI + 0.25, turn)} coat="#1fb3a3" hair="tuft"
        mood={f < 60 ? "worried" : f < 130 ? "scared" : "determined"} blinkT={blink(f, 1)} look={f < 130 ? [0, -2] : [0, 0]}
        headTurn={Math.sin(f * 0.05) * 6} armL={f < 130 ? 20 + Math.sin(f * 0.2) * 8 : 12} armR={f < 130 ? 20 - Math.sin(f * 0.2) * 8 : 12} elbowL={-30} elbowR={-30}
        sweat={f / 30} />
    </>
  );
};

export const LastDoor3D: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 6), ramp(f, FILM_FRAMES - 12, FILM_FRAMES - 1));
  return (
    <AbsoluteFill style={{ backgroundColor: "#141a3a" }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/last-door-3d/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_water" ambVol={0.45} sfx={SFX} />
      <ThreeCanvas width={1080} height={1920} shadows linear={false} flat={false} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Scene />
      </ThreeCanvas>
      {/* vignette + darker floor band under the captions */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(5,7,13,0) 55%, rgba(5,7,13,0.55) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(rgba(5,7,13,0) 66%, rgba(5,7,13,0.45) 80%, rgba(5,7,13,0.55) 100%)" }} />
      <Captions f={f} words={WORDS} chunks={CHUNKS} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};
