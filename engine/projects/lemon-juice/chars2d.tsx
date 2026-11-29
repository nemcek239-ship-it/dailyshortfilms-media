import React, { useMemo } from "react";
import * as THREE from "three";

// 2D characters in a 3D world: each character is a flat hand-drawn card (Canvas2D) that turns to face the lens.
// Design canvas 600x1000 (drawn at 2x), soles at y=975, bean head, stick limbs, plum ink. World height 1.75 m.
export type Mood2D = "neutral" | "smug" | "happy" | "shocked" | "confused" | "worried" | "sly";
export type Hold2D = null | "lemon" | "lemonFace" | "tv";
export type Char2DProps = {
  position: [number, number, number]; cam: [number, number, number];
  body: string; skin?: string; hat?: null | { kind: "beanie" | "cap"; color: string }; glasses?: boolean; coat?: "hoodie" | "labcoat" | "uniform";
  mood?: Mood2D; blink?: number; look?: [number, number]; flip?: boolean;
  armL?: number; armR?: number; elbowL?: number; elbowR?: number; walk?: number; hold?: Hold2D; holdT?: number; tvOn?: number; scale?: number; tint?: string;
};

const INK = "#241726";
const W = 600, H = 1000, S = 2, WORLD_H = 1.75, WORLD_W = WORLD_H * (W / H);

function draw(g: CanvasRenderingContext2D, p: Char2DProps) {
  const { body, skin = "#f2c9a0", hat = null, glasses = false, coat = "hoodie", mood = "neutral", blink = 0, look = [0, 0],
    armL = 8, armR = 8, elbowL = 0, elbowR = 0, walk = 0, hold = null, holdT = 0, tvOn = 1 } = p;
  g.setTransform(S, 0, 0, S, 0, 0);
  g.clearRect(0, 0, W, H);
  g.lineCap = "round"; g.lineJoin = "round";
  const d = Math.PI / 180;
  const stroke = (w = 10) => { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
  const stick = (x1: number, y1: number, x2: number, y2: number, w = 13) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
  const dot = (x: number, y: number, r: number, c = INK) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
  const lemon = (x: number, y: number, r = 34, rot = 0.3) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.ellipse(0, 0, r * 1.25, r, 0, 0, 7); g.fillStyle = "#f6d33a"; g.fill(); stroke(8);
    g.beginPath(); g.ellipse(r * 1.25, 0, 7, 6, 0, 0, 7); g.fillStyle = "#f6d33a"; g.fill(); stroke(6);
    g.beginPath(); g.ellipse(-r * 0.3, -r * 0.35, r * 0.4, r * 0.18, -0.3, 0, 7); g.fillStyle = "rgba(255,255,230,0.7)"; g.fill();
    g.beginPath(); g.ellipse(4, 0, 9, 16, 0.5, 0, 7); g.fillStyle = "#6a9a2a"; g.fill(); // leaf
    g.restore();
  };

  // legs (stick) + shoes
  const sw = Math.sin(walk) * 22, lift = Math.abs(Math.sin(walk)) * 8;
  [[-1, sw], [1, -sw]].forEach(([s, o]) => {
    stick(300 + s * 40, 690, 300 + s * 44 + o, 960 - (o > 0 ? lift : 0));
    g.beginPath(); g.ellipse(300 + s * 44 + o + s * 14, 966 - (o > 0 ? lift : 0), 30, 14, 0, 0, 7); g.fillStyle = INK; g.fill();
  });

  // body: bean
  g.beginPath(); g.ellipse(300, 540, 118, 168, 0, 0, 7); g.fillStyle = body; g.fill(); stroke(11);
  if (coat === "hoodie") { // pocket + strings
    g.beginPath(); g.moveTo(232, 610); g.quadraticCurveTo(300, 590, 368, 610); g.lineTo(356, 660); g.quadraticCurveTo(300, 672, 244, 660); g.closePath(); stroke(7);
    stick(280, 400, 276, 470, 6); stick(320, 400, 324, 470, 6);
  }
  if (coat === "labcoat") { stick(300, 390, 300, 700, 6); dot(286, 470, 6); dot(286, 540, 6); dot(286, 610, 6);
    g.beginPath(); g.moveTo(210, 430); g.lineTo(300, 520); g.lineTo(390, 430); stroke(6); g.fillStyle = "#7fb0d8"; g.fillRect(330, 470, 34, 44); g.strokeRect(330, 470, 34, 44); }
  if (coat === "uniform") { g.beginPath(); g.moveTo(240, 420); g.lineTo(300, 470); g.lineTo(360, 420); stroke(6);
    g.beginPath(); g.moveTo(335, 480); g.lineTo(352, 500); g.lineTo(345, 528); g.lineTo(325, 528); g.lineTo(318, 500); g.closePath(); g.fillStyle = "#f0c23a"; g.fill(); stroke(5);
    g.fillStyle = INK; g.fillRect(186, 640, 228, 20); }

  // arms: angle from straight down; positive swings outward/up, elbow adds bend
  const arm = (s: 1 | -1, a: number, e: number) => {
    const sx = 300 + s * 100, sy = 440;
    const ex = sx + s * Math.sin(a * d) * 125, ey = sy + Math.cos(a * d) * 125;
    const hx = ex + s * Math.sin((a + e) * d) * 120, hy = ey + Math.cos((a + e) * d) * 120;
    stick(sx, sy, ex, ey); stick(ex, ey, hx, hy); dot(hx, hy, 15);
    return [hx, hy] as const;
  };
  arm(-1, armL, elbowL);
  const [hx, hy] = hold === "lemonFace" ? [0, 0] : arm(1, armR, elbowR);

  // head: bean, slightly narrower chin
  g.beginPath();
  g.moveTo(300, 72);
  g.bezierCurveTo(395, 70, 455, 140, 452, 222);
  g.bezierCurveTo(450, 305, 385, 360, 300, 360);
  g.bezierCurveTo(215, 360, 150, 305, 148, 222);
  g.bezierCurveTo(145, 140, 205, 70, 300, 72);
  g.closePath(); g.fillStyle = skin; g.fill(); stroke(11);

  // hat
  if (hat?.kind === "beanie") {
    g.beginPath(); g.moveTo(166, 150); g.bezierCurveTo(175, 50, 425, 50, 434, 150); g.closePath(); g.fillStyle = hat.color; g.fill(); stroke(10);
    g.beginPath(); g.roundRect(156, 132, 288, 40, 18); g.fillStyle = hat.color; g.fill(); stroke(9);
    g.beginPath(); for (let x = 180; x < 430; x += 22) { g.moveTo(x, 138); g.lineTo(x, 166); } g.strokeStyle = "rgba(36,23,38,0.35)"; g.lineWidth = 4; g.stroke();
    dot(300, 52, 22, hat.color); g.beginPath(); g.arc(300, 52, 22, 0, 7); stroke(8);
  }
  if (hat?.kind === "cap") {
    g.beginPath(); g.moveTo(170, 150); g.bezierCurveTo(180, 62, 420, 62, 430, 150); g.closePath(); g.fillStyle = hat.color; g.fill(); stroke(10);
    g.beginPath(); g.ellipse(300, 150, 150, 18, 0, 0, 7); g.fillStyle = "#151c3a"; g.fill(); stroke(8);
    g.beginPath(); g.moveTo(286, 92); g.lineTo(300, 82); g.lineTo(314, 92); g.lineTo(300, 120); g.closePath(); g.fillStyle = "#f0c23a"; g.fill(); stroke(4);
  }

  // face
  const E: Record<Mood2D, { lid: number; by: number; br: number; mouth: string }> = {
    neutral: { lid: 1, by: 0, br: 0.05, mouth: "flat" }, smug: { lid: 0.62, by: 4, br: 0.3, mouth: "smirk" }, happy: { lid: 0.9, by: -4, br: -0.05, mouth: "grin" },
    shocked: { lid: 1.25, by: -14, br: -0.15, mouth: "o" }, confused: { lid: 1.05, by: -8, br: -0.35, mouth: "wobble" }, worried: { lid: 1, by: -8, br: -0.4, mouth: "frown" },
    sly: { lid: 0.55, by: 2, br: 0.35, mouth: "smirk" },
  };
  const m = E[mood];
  const open = Math.max(0.06, 1 - blink) * m.lid;
  [-1, 1].forEach((s) => {
    const ex = 300 + s * 60, ey = 222;
    g.beginPath(); g.ellipse(ex, ey, 40, 46 * open, 0, 0, 7); g.fillStyle = "#fffdf6"; g.fill(); stroke(7);
    if (open > 0.2) { g.save(); g.beginPath(); g.ellipse(ex, ey, 40, 46 * open, 0, 0, 7); g.clip(); dot(ex + look[0] * 2.2, ey + look[1] * 2.2, 17); g.restore(); }
    // brow
    g.save(); g.translate(ex, ey - 62 + m.by); g.rotate(s * m.br); stick(-26, 0, 26, 0, 12); g.restore();
    if (glasses) { g.beginPath(); g.arc(ex, ey, 52, 0, 7); stroke(7); }
  });
  if (glasses) stick(292, 222, 308, 222, 7);
  g.beginPath();
  const my = 305;
  if (m.mouth === "flat") { g.moveTo(272, my); g.lineTo(328, my); stroke(9); }
  if (m.mouth === "smirk") { g.moveTo(266, my - 2); g.quadraticCurveTo(310, my + 18, 340, my - 12); stroke(9); }
  if (m.mouth === "grin") { g.moveTo(256, my - 10); g.quadraticCurveTo(300, my + 34, 344, my - 10); g.closePath(); g.fillStyle = "#5a1e2a"; g.fill(); stroke(8); }
  if (m.mouth === "o") { g.ellipse(300, my + 4, 18, 24, 0, 0, 7); g.fillStyle = "#5a1e2a"; g.fill(); stroke(8); }
  if (m.mouth === "frown") { g.moveTo(270, my + 10); g.quadraticCurveTo(300, my - 14, 330, my + 10); stroke(9); }
  if (m.mouth === "wobble") { g.moveTo(268, my + 4); g.quadraticCurveTo(284, my - 8, 300, my + 4); g.quadraticCurveTo(316, my + 14, 332, my); stroke(9); }

  // held props
  if (hold === "lemon") lemon(hx, hy - 30, 36, -0.2);
  if (hold === "lemonFace") { const a = holdT * 0.4; const lx = 372 + Math.cos(a) * 14, ly = 270 + Math.sin(a) * 18; lemon(lx, ly, 34, 0.6); dot(lx + 30, ly + 30, 15); stick(400, 440, lx + 30, ly + 30); }
  if (hold === "tv") {
    g.save(); g.translate(300, 560); g.scale(1.35, 1.35);
    g.beginPath(); g.roundRect(-130, -95, 260, 190, 16); g.fillStyle = "#2a2630"; g.fill(); stroke(9);
    g.beginPath(); g.roundRect(-112, -78, 224, 156, 8); const v = Math.round(60 + 160 * tvOn); g.fillStyle = `rgb(${v * 0.5},${v * 0.6},${v * 0.7})`; g.fill();
    if (tvOn > 0.5) { // tiny drawing of the robber on the tape
      g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fillStyle = "#f2c9a0"; g.fill(); stroke(5);
      g.beginPath(); g.moveTo(-40, -14); g.bezierCurveTo(-36, -60, 36, -60, 40, -14); g.closePath(); g.fillStyle = "#c0393a"; g.fill(); stroke(5);
      dot(-15, 4, 11, "#fff"); dot(15, 4, 11, "#fff"); dot(-15, 5, 5); dot(15, 5, 5);
      g.beginPath(); g.moveTo(-14, 22); g.quadraticCurveTo(0, 32, 14, 22); stroke(4);
      dot(-88, -58, 8, "#e03a3a"); g.fillStyle = "#fff"; g.font = "800 22px InterLocal, sans-serif"; g.fillText("REC", -74, -50);
    }
    g.restore();
  }
}

export const Char2D: React.FC<Char2DProps> = (p) => {
  const { canvas, tex } = useMemo(() => {
    const c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return { canvas: c, tex: t };
  }, []);
  const key = JSON.stringify({ ...p, position: 0, cam: 0, holdT: p.hold === "lemonFace" ? p.holdT : 0 });
  useMemo(() => { draw(canvas.getContext("2d")!, p); tex.needsUpdate = true; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [x, y, z] = p.position, s = p.scale ?? 1;
  const yaw = Math.atan2(p.cam[0] - x, p.cam[2] - z);
  return (
    <group position={[x, y, z]}>
      {/* contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} scale={[0.34 * s, 0.2 * s, 1]}>
        <circleGeometry args={[1, 32]} /><meshBasicMaterial color="#120c1c" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      <group rotation={[0, yaw, 0]} scale={[p.flip ? -s : s, s, s]}>
        <mesh position={[0, WORLD_H / 2 - WORLD_H * 0.025, 0]}>
          <planeGeometry args={[WORLD_W, WORLD_H]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.5} color={p.tint ?? "#ffffff"} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};
