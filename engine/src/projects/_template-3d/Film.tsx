import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Captions, Sfx, Soundtrack } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";
import { blink, CamKey, camAt, CameraRig, Character, Crate, G, Glow, kick, lerp, Painted, Picture, planks, Plant, ramp, RendererSetup, Shelf, smoother, Soft, soft, StringLights, stripes } from "./kit3d";

// "The Last Door" — 3D PILOT (first ~13 s), 9:16. A dark room filling with water; a wall timer counts down from 0:60;
// three doors: red handle, blue handle, no handle at all. Night = luminous blue (not black) + one warm practical bulb;
// moonlight from a high window as the back/rim light. Camera beats every ~1 s (push, crane, macro, whip, dolly), never still.
// Key frames: sixty f26 · escape f64 · water f109 · three doors f148–176 · red handle f210 · blue handle f264 · The last f302 · no handle at all f347–371 ·
// choose the red door f395–431 · Nothing f448 · neck f516 · notice f563 · message f589 · wall f617 · exit f651 · behind f671 · turn f713 · wall f749 ·
// opening f786 · something f821 · darkness f867 · enter f912 · voice ends f922.
const FRONT = 4.6;

export const FILM_FRAMES = VOICE_END + 78; // 1000
const DOORS = [-1.8, 0, 1.8];
const BACK = -3;

export const SFX: Sfx[] = [
  ...Array.from({ length: 30 }, (_, i) => [8 + i * 30, "sfx_tick", i < 15 ? 0.2 : 0.26] as [number, string, number]).filter(([t]) => t < 700),
  [140, "sfx_whoosh", 0.3], [204, "sfx_whoosh", 0.18], [258, "sfx_whoosh", 0.18], [296, "sfx_whoosh", 0.22], [362, "sfx_thud", 0.35],
  [392, "sfx_splash", 0.4], [436, "sfx_latch", 0.45], [452, "sfx_latch", 0.4], [466, "sfx_thud", 0.3], [500, "sfx_gulp", 0.3],
  [544, "sfx_whoosh", 0.2], [645, "sfx_reveal_hit", 0.3], [706, "sfx_whoosh", 0.32], [748, "sfx_slide", 0.5], [838, "sfx_reveal_hit", 0.45], [898, "sfx_whoosh", 0.2],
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
  { f: 388, dur: 22, pose: { pos: [1.3, 1.75, 0.7], look: [-1.3, 1.1, -2.4], fov: 56, roll: -2 } },     // you choose the red door (wade)
  { f: 420, dur: 18, pose: { pos: [-0.75, 1.4, -1.35], look: [-1.55, 1.15, -2.75], fov: 50 } },        // hand on the red handle
  { f: 446, dur: 12, ease: "out", pose: { pos: [-1.05, 1.22, -2.0], look: [-1.45, 1.08, BACK], fov: 44, roll: 3 } }, // nothing happens (rattle)
  { f: 490, dur: 22, pose: { pos: [-1.2, 1.3, -2.74], look: [-1.72, 1.34, -1.9], fov: 64, roll: 4 } }, // at the water line: up to the neck
  { f: 542, dur: 1, pose: { pos: [-0.9, 2.2, -0.9], look: [-1.6, 2.45, BACK], fov: 54 } },           // cut: a message on the wall
  { f: 548, dur: 60, pose: { pos: [-1.1, 2.25, -1.3], look: [-1.6, 2.47, BACK], fov: 50 } },           // a message on the wall
  { f: 640, dur: 22, pose: { pos: [-1.55, 2.45, -2.05], look: [-1.6, 2.5, BACK], fov: 44 } },          // push: "the exit is behind you"
  { f: 702, dur: 14, ease: "out", pose: { pos: [-1.45, 1.45, -0.6], look: [-1.72, 1.38, -1.9], fov: 48, roll: -3 } }, // whip: his face as he turns
  { f: 742, dur: 1, pose: { pos: [-2.55, 1.75, -2.75], look: [0, 1.35, FRONT], fov: 62 } },         // cut (reverse): the far wall starts to open         // reverse: the far wall starts to open
  { f: 806, dur: 70, pose: { pos: [-0.9, 1.5, 1.4], look: [0, 1.35, FRONT], fov: 48 } },             // slow push into the darkness
  { f: 896, dur: 18, pose: { pos: [-1.5, 1.42, -0.5], look: [-1.75, 1.36, -1.9], fov: 46 } },       // you: would you enter?
];

// ---------- set: a cluttered, cozy room that is filling with water (cozy 3D cartoon look) ----------
const WALL = "#6c7184", WALL_D = "#5a5f72";
const Room: React.FC<{ f: number; water: number; flick: number }> = ({ f, water, flick }) => {
  const secs = Math.max(0, 60 - Math.floor(f / 30));
  const bobY = (k: number) => water + Math.sin(f * 0.06 + k) * 0.02;
  return (
    <group>
      {/* shell: wood floor, painted walls, dark ceiling, skirting */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} receiveShadow><planeGeometry args={[7, 10]} /><primitive object={soft("#ffffff", 0.8, planks("#8a5a3a", "#7a4e32"))} attach="material" /></mesh>
      <mesh position={[0, 1.7, BACK]} receiveShadow><planeGeometry args={[7, 3.4]} /><primitive object={soft(WALL)} attach="material" /></mesh>
      <mesh position={[-3.4, 1.7, 0.8]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[10, 3.4]} /><primitive object={soft(WALL_D)} attach="material" /></mesh>
      <mesh position={[3.4, 1.7, 0.8]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[10, 3.4]} /><primitive object={soft(WALL_D)} attach="material" /></mesh>
      <mesh position={[0, 3.4, 0.8]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[7, 10]} /><primitive object={soft("#2e2f3a")} attach="material" /></mesh>
      <Soft geo={G.box} color="#e9e2d6" position={[0, 0.07, BACK + 0.02]} scale={[7, 0.14, 0.04]} />
      {/* the front wall ("behind you"): two panels slide apart onto darkness; something stands inside */}
      <FrontWall f={f} />
      {/* rug (under water) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.012, 0.7]} receiveShadow><planeGeometry args={[2.2, 1.5]} /><primitive object={soft("#ffffff", 0.95, stripes("#b0453c", "#d9b77a"))} attach="material" /></mesh>
      {/* window on the left wall: cool moonlight */}
      <group position={[-3.38, 2.1, -1.2]} rotation={[0, Math.PI / 2, 0]}>
        <Soft geo={G.box} color="#e9e2d6" scale={[1.0, 1.1, 0.06]} />
        <mesh position={[0, 0, 0.035]}><planeGeometry args={[0.86, 0.96]} /><meshBasicMaterial color={new THREE.Color(0.55, 0.68, 1.2)} toneMapped={false} /></mesh>
        <Soft geo={G.box} color="#e9e2d6" position={[0, 0, 0.04]} scale={[0.04, 0.96, 0.02]} /><Soft geo={G.box} color="#e9e2d6" position={[0, 0, 0.04]} scale={[0.86, 0.04, 0.02]} />
        <Soft geo={G.box} color="#8c2f3a" position={[-0.6, -0.05, 0.1]} scale={[0.22, 1.3, 0.05]} rough={0.95} />
      </group>
      {/* doors on the back wall: frame, panels, handle (red / blue / none) */}
      {DOORS.map((x, i) => (
        <group key={x} position={[x, 0, BACK + 0.06]}>
          <Soft geo={G.box} color="#e9e2d6" position={[0, 1.12, 0]} scale={[1.16, 2.28, 0.08]} />
          <Soft geo={G.box} color={["#7a5440", "#6a5a4c", "#4e4a52"][i]} position={[0, 1.05, 0.045]} scale={[0.98, 2.08, 0.06]} rough={0.7} />
          {[1.45, 0.55].map((y, k) => <Soft key={k} geo={G.box} color={["#8a6450", "#7a6a5c", "#5e5a62"][i]} position={[0, y, 0.082]} scale={[0.7, k ? 0.6 : 0.75, 0.02]} rough={0.7} />)}
          {i < 2 && <group position={[0.36, 1.05, 0.11]}>
            <Soft geo={G.cyl} color="#c9b48a" rotation={[Math.PI / 2, 0, 0]} scale={[0.028, 0.08, 0.028]} rough={0.3} />
            <Soft geo={G.sphere} color={i === 0 ? "#e0453c" : "#3a7be0"} emissive={i === 0 ? "#e0453c" : "#3a7be0"} ei={0.35} rough={0.3} position={[0, 0, 0.06]} scale={0.055} />
          </group>}
        </group>
      ))}
      {/* pictures between the doors, the countdown above the middle door */}
      <Picture position={[-0.9, 1.45, BACK + 0.03]} w={0.3} h={0.36} seed="a" />
      <Painted text="THE EXIT IS BEHIND YOU" w={1.1} h={0.17} position={[-1.6, 2.5, BACK + 0.02]} fg="#8a2a22" bg="none" font="800 64px InterLocal, sans-serif" glow={lerp(0.75, 1.15, smoother(ramp(f, 560, 600)))} />
      <Picture position={[0.9, 1.6, BACK + 0.03]} w={0.3} h={0.38} seed="b2" />
      <Soft geo={G.box} color="#17151d" position={[0, 2.68, BACK + 0.05]} scale={[0.95, 0.42, 0.08]} rough={0.5} />
      <Painted text={`0:${String(secs).padStart(2, "0")}`} w={0.82} h={0.32} position={[0, 2.68, BACK + 0.095]} fg="#ff5a4a" bg="#0b0a10" glow={f % 30 < 24 ? 1 : 0.6} />
      {/* shelves on both side walls, a plant, crates, a floor lamp */}
      <Shelf position={[-3.2, 0.0, 0.9]} rotation={[0, Math.PI / 2, 0]} w={1.4} h={2.0} seed="L" />
      <Shelf position={[3.2, 0.0, -0.4]} rotation={[0, -Math.PI / 2, 0]} w={1.2} h={1.8} seed="R" />
      <Picture position={[3.37, 2.35, 1.2]} rotation={[0, -Math.PI / 2, 0]} w={0.5} h={0.36} seed="c7" />
      <Plant position={[2.7, 0, -2.5]} s={1.3} />
      <Crate position={[-1.7, bobY(1) - 0.1, 0.5]} rotation={[0.05, 0.5 + Math.sin(f * 0.03) * 0.05, 0.04]} s={0.42} />
      <Crate position={[1.3, bobY(2) - 0.1, 1.6]} rotation={[-0.04, -0.3, 0.06]} s={0.32} color="#c99a62" />
      <group position={[2.6, 0, 1.9]}>
        <Soft geo={G.cyl} color="#2a2630" position={[0, 0.02, 0]} scale={[0.18, 0.04, 0.18]} />
        <Soft geo={G.cyl} color="#2a2630" position={[0, 0.8, 0]} scale={[0.02, 1.6, 0.02]} />
        <Soft geo={G.cyl} color="#e9dcc4" emissive="#ffcf8a" ei={0.6 * flick} position={[0, 1.65, 0]} scale={[0.2, 0.26, 0.2]} rough={0.9} />
        <Glow position={[0, 1.62, 0.15]} size={0.9 * flick} opacity={0.55} />
      </group>
      <group position={[-2.75, 0, -2.6]}>
        <Soft geo={G.box} color="#6a4a36" position={[0, 0.35, 0]} scale={[0.5, 0.06, 0.4]} />
        {[[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]].map(([x, z], i) => <Soft key={i} geo={G.box} color="#5a3e2c" position={[x, 0.17, z]} scale={[0.04, 0.34, 0.04]} />)}
        <Soft geo={G.cyl} color="#3a5a7a" position={[0, 0.48, 0]} scale={[0.07, 0.2, 0.07]} rough={0.4} />
        <Soft geo={G.cyl} color="#f1e3c8" emissive="#ffcf8a" ei={0.7 * flick} position={[0, 0.66, 0]} scale={[0.14, 0.16, 0.14]} />
        <Glow position={[0, 0.66, 0.1]} size={0.6 * flick} opacity={0.6} />
        <pointLight position={[0, 0.8, 0.2]} intensity={2.2 * flick} distance={2.6} decay={2} color="#ffbf78" />
      </group>
      <group position={[2.55, 0, -2.65]}>
        <Crate position={[0, 0.16, 0]} s={0.44} color="#c99a62" />
        <Crate position={[0.05, 0.5, 0.02]} rotation={[0, 0.3, 0]} s={0.34} color="#b88a5a" />
      </group>
      <group position={[0.9, 2.15, BACK + 0.05]}>
        <Soft geo={G.box} color="#6a4a36" scale={[0.6, 0.06, 0.06]} />
        {[-0.2, 0, 0.2].map((x, i) => <Soft key={i} geo={G.cyl} color="#c9b48a" position={[x, -0.05, 0.05]} rotation={[Math.PI / 2.6, 0, 0]} scale={[0.012, 0.1, 0.012]} rough={0.3} />)}
        <Soft geo={G.sphere} color="#c0453a" position={[-0.2, -0.16, 0.1]} scale={[0.12, 0.08, 0.12]} rough={0.9} />
      </group>
      {/* string lights across the room */}
      <StringLights from={[-3.3, 3.05, -2.8]} to={[3.3, 3.05, -2.8]} n={18} sag={0.3} f={f} />
      <StringLights from={[-3.3, 3.1, 1.6]} to={[3.3, 3.1, -0.4]} n={16} sag={0.35} f={f + 40} />
    </group>
  );
};

const FrontWall: React.FC<{ f: number }> = ({ f }) => {
  const open = smoother(ramp(f, 752, 800)) * 0.85;
  const eyes = smoother(ramp(f, 836, 850)), bl = blink(f, 9);
  return (
    <group position={[0, 0, FRONT]}>
      {/* wall with a 1.6 m opening, panels slide sideways */}
      <Soft geo={G.box} color={WALL} position={[-2.25, 1.7, 0]} scale={[2.5, 3.4, 0.1]} rough={0.9} />
      <Soft geo={G.box} color={WALL} position={[2.25, 1.7, 0]} scale={[2.5, 3.4, 0.1]} rough={0.9} />
      <Soft geo={G.box} color={WALL} position={[0, 2.85, 0]} scale={[2.0, 1.1, 0.1]} rough={0.9} />
      <mesh position={[0, 1.15, 0.6]}><boxGeometry args={[2.0, 2.3, 1.1]} /><meshBasicMaterial color="#050508" side={THREE.BackSide} /></mesh>
      {[-1, 1].map((s) => <Soft key={s} geo={G.box} color="#5f6476" position={[s * (0.4 + open * 0.9), 1.15, -0.04]} scale={[0.8, 2.3, 0.08]} rough={0.9} />)}
      {/* something in the darkness: a tall shape and two glowing eyes */}
      <group position={[0.1, 0, 0.75]}>
        <mesh position={[0, 1.15, 0]} scale={[0.32, 1.1, 0.25]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color="#0b0b12" /></mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.12, 1.75, -0.24]}>
            <mesh scale={[0.06, 0.035 * Math.max(0.1, 1 - bl) * eyes, 0.01]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={new THREE.Color(1.6, 1.9, 2.0)} toneMapped={false} /></mesh>
            <Glow position={[0, 0, -0.03]} size={0.5 * eyes} color="#bfe8ff" opacity={0.9 * eyes} />
          </group>
        ))}
      </group>
    </group>
  );
};
const WATER_KEYS: [number, number][] = [[0, 0.18], [380, 0.62], [486, 0.74], [535, 1.12], [1000, 1.2]];
const waterAt = (f: number) => { for (let i = 1; i < WATER_KEYS.length; i++) { const [a, va] = WATER_KEYS[i - 1], [b, vb] = WATER_KEYS[i]; if (f <= b) return lerp(va, vb, smoother(ramp(f, a, b))); } return WATER_KEYS[WATER_KEYS.length - 1][1]; };

// water surface: a plane with deterministic ripples (pure function of frame)
const Water: React.FC<{ f: number; y: number }> = ({ f, y }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(7, 10, 70, 100), []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getY(i);
    pos.setZ(i, Math.sin(x * 3.1 + f * 0.11) * 0.012 + Math.sin(z * 2.3 - f * 0.08) * 0.01 + Math.sin((x + z) * 6 + f * 0.2) * 0.004);
  }
  pos.needsUpdate = true; geo.computeVertexNormals();
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0.8]}>
      <meshPhysicalMaterial color="#3a8fb8" transparent opacity={0.68} roughness={0.12} metalness={0} clearcoat={1} clearcoatRoughness={0.08} />
    </mesh>
  );
};

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const water = waterAt(f);
  const flick = (1 - 0.6 * Math.sin(Math.PI * ramp(f, 294, 316))) * (1 - 0.45 * smoother(ramp(f, 830, 860))); // slow dims only (no strobing)
  const pose = camAt(f, CAMS);
  // hero: faces us in the hook, turns to the doors on "three doors"
  const turn = smoother(ramp(f, 128, 150));
  const wade = smoother(ramp(f, 394, 432));                       // walk to the red door
  const stepBack = smoother(ramp(f, 476, 500));                  // steps back from the door as the water rises
  const heroX = lerp(0.15, -1.72, wade), heroZ = lerp(lerp(0.6, -2.3, wade), -1.9, stepBack);
  const back = smoother(ramp(f, 710, 734));                       // turn around
  const heroYaw = f < 394 ? lerp(0.25, Math.PI + 0.25, turn) : f < 710 ? lerp(Math.PI + 0.25, Math.PI, wade) : lerp(Math.PI, 0.05, back);
  const pull = f >= 432 && f < 480 ? Math.sin((f - 432) * 0.9) * 10 : 0;
  return (
    <>
      <RendererSetup exposure={1.2} />
      <CameraRig pose={pose} shake={kick(f, [362, 452, 466, 838], 0.022)} />
      <color attach="background" args={["#1a1c28"]} />
      <fog attach="fog" args={["#2a2632", 6, 16]} />
      <hemisphereLight args={["#8a94c8", "#3a2a26", 0.55]} />
      <directionalLight position={[-6, 3.6, -1.2]} intensity={1.2} color="#9fb6ff" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.025}
        shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <pointLight position={[0, 2.75, -2.4]} intensity={7 * flick} distance={7} decay={2} color="#ffc27a" />
      <pointLight position={[0.2, 2.8, 0.7]} intensity={6 * flick} distance={7} decay={2} color="#ffbf78" />
      <pointLight position={[2.6, 1.6, 1.9]} intensity={5 * flick} distance={5} decay={2} color="#ffb870" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.001} />
      <pointLight position={[heroX + 0.9 * Math.sin(heroYaw + 0.7), 1.9, heroZ + 0.9 * Math.cos(heroYaw + 0.7)]} intensity={2.6} distance={3.2} decay={2} color="#ffd2a8" />
      <pointLight position={[0.15, 1.6, 2.4]} intensity={1.6} distance={4} decay={2} color="#ffd9b8" />
      <Room f={f} water={water} flick={flick} />
      <Water f={f} y={water} />
      <Character position={[heroX, 0, heroZ]} yaw={heroYaw} walk={(wade > 0 && wade < 1) || (stepBack > 0 && stepBack < 1) ? f * 0.3 : 0} coat="#1f8f86" coatLine="#f2d27a" coatDark="#0d3b3a" hair="cap" hairColor="#6b4a32"
        mood={f < 60 ? "worried" : f < 130 ? "scared" : f < 440 ? "determined" : f < 560 ? "scared" : f < 700 ? "surprised" : f < 830 ? "worried" : "scared"}
        blinkT={blink(f, 1)} look={f < 130 ? [0, -2] : f > 560 && f < 700 ? [4, -10] : [0, 0]}
        headTurn={f > 560 && f < 700 ? 18 : Math.sin(f * 0.05) * 6}
        armL={f < 130 ? 20 + Math.sin(f * 0.2) * 8 : 12} armR={f >= 428 && f < 486 ? 80 + pull : f < 130 ? 20 - Math.sin(f * 0.2) * 8 : 12} elbowL={-30} elbowR={f >= 428 && f < 486 ? -10 : -30}
        sweat={f / 30} />
    </>
  );
};

export const LastDoor3D: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 6), ramp(f, FILM_FRAMES - 12, FILM_FRAMES - 1));
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1c28" }}>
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
