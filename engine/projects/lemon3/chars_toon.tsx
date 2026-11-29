import React, { useMemo } from "react";
import * as THREE from "three";
import { Pen, bodyFront, Expr, Outfit, Prop, SKIN } from "../../videos/bridge/toon";
import { cardShade, CARD_K } from "../../videos/bridge/cardshade";
import { NOINK } from "../../videos/bridge/ink";

// Adapter: the story's character calls -> the cartoon-3d-short template cast (toon.ts bodyFront on a lit card,
// cardshade.ts material, NOINK layer so the world ink pass never outlines it; the drawing carries its own plum ink).
export type Mood2D = "neutral" | "smug" | "happy" | "shocked" | "confused" | "worried" | "sly";
export type Char2DProps = {
  position: [number, number, number]; cam: [number, number, number];
  body: string; skin?: string; hat?: null | { kind: "beanie" | "cap"; color: string }; glasses?: boolean; coat?: "hoodie" | "labcoat" | "uniform";
  mood?: Mood2D; blink?: number; look?: [number, number]; flip?: boolean; hair?: string;
  armL?: number; armR?: number; elbowL?: number; elbowR?: number; walk?: number; hold?: null | "lemon" | "lemonFace" | "tv"; holdT?: number; tvOn?: number; scale?: number; tint?: string;
};
const EXPR: Record<Mood2D, Expr> = { neutral: "neutral", smug: "smile", happy: "grin", shocked: "shock", confused: "nervous", worried: "nervous", sly: "smile" };
const SU = 0.00216, K = 2, CW = 600, CH = 1000, SCALE = 0.85; // card scale: head centre at ~1.32 m like the old rig
const GEO = (() => { const g = new THREE.PlaneGeometry(CW * SU, CH * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const seedOf = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 997; return h; };

export const Char2D: React.FC<Char2DProps> = (p) => {
  const o: Outfit = {
    jacket: p.coat === "labcoat" ? "#f1efe6" : p.body, pants: p.coat === "uniform" ? "#1d2748" : "#33384c", boots: "#3a2a22",
    skin: p.skin ?? SKIN, buttons: p.coat === "uniform" ? "#e8c45a" : p.coat === "labcoat" ? "#c9ccd2" : undefined,
    hat: p.hat ? "cap" : "hair", cap: p.hat?.color, hair: p.hair ?? (p.coat === "labcoat" ? (p.skin ? "#2a201a" : "#a9a9b2") : "#5a3b2a"),
  };
  const wave = p.hold ? undefined : (p.armR ?? 0) > 90 ? Math.min(1, ((p.armR ?? 0) - 90) / 60) : undefined;
  const prop: Prop = p.hold === "lemon" ? "lemon" : p.hold === "tv" ? "tv" : p.hold === "lemonFace" ? ["rub", (p.holdT ?? 0) * 0.4] : null;
  const opts = {
    expr: EXPR[p.mood ?? "neutral"], blink: p.blink ?? 0, look: Math.max(-1, Math.min(1, (p.look?.[0] ?? 0) / 8)),
    mode: (p.walk ? "stroll" : "stand") as "stroll" | "stand", phase: p.walk ? (p.walk / (Math.PI * 2)) % 1 : 0, prop, wave, seed: seedOf(p.body + (p.skin ?? "")),
  };
  const key = JSON.stringify([o, opts]);
  const { tex, mat, dmat, cv } = useMemo(() => {
    const c = document.createElement("canvas"); c.width = CW * K; c.height = CH * K;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = cardShade(new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide }));
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5, side: THREE.DoubleSide });
    return { tex: t, mat: m, dmat: dm, cv: c };
  }, []);
  useMemo(() => {
    const g = cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(K, 0, 0, K, 0, 0);
    bodyFront(new Pen(g), o, opts);
    tex.needsUpdate = true;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [x, y, z] = p.position, s = (p.scale ?? 1) * SCALE;
  const yaw = Math.atan2(p.cam[0] - x, p.cam[2] - z);
  return (
    <group position={[x, y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} scale={[0.3 * s, 0.16 * s, 1]} layers={NOINK}>
        <circleGeometry args={[1, 32]} /><meshBasicMaterial color="#1a1228" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh geometry={GEO} material={mat} customDepthMaterial={dmat} rotation={[0, yaw, 0]} scale={[p.flip ? -s : s, s, s]} layers={NOINK} receiveShadow renderOrder={1}
        onBeforeRender={(r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; }} />
    </group>
  );
};
