// "Sticker" cartoon cast: flat 2D cutout characters with a thick dark-brown outline and a white sticker border,
// big egg heads (narrow crown, wide jaw), bushy brows, heavy-lidded eyes, round pink nose, blush, sleeved arms with mitten hands.
// Original designs for this channel. Design canvas 600x1000, soles at y=975. Pure function of its inputs (deterministic).

export type Who = "robber" | "officer" | "drGrey" | "drRose" | "clerk";
export type Face = "neutral" | "smug" | "happy" | "shocked" | "confused" | "sly";
export type Pose = "hang" | "hips" | "wave" | "thumbs" | "handsUp" | "point" | "lemonUp" | "rub" | "tablet" | "knock";
export type StickerOpts = { who: Who; face: Face; pose: Pose; blink: number; look: number; walk: number; t: number; tvOn?: number };

const LINE = "#3a2418";
type Look = {
  skin: string; top: string; pants: string; shoe: string; sole: string; lace?: string;
  coat: "hoodie" | "uniform" | "labcoat" | "blouse"; inner?: string; brow: string;
};
const CAST: Record<Who, Look> = {
  robber: { skin: "#f6cfaa", top: "#7a4cc2", pants: "#5d87c9", shoe: "#fbfaf6", sole: "#d9d4ca", lace: "#d83a32", coat: "hoodie", brow: "#1b1412" },
  officer: { skin: "#b57a4e", top: "#8cc6ee", pants: "#26346a", shoe: "#2a2228", sole: "#151015", coat: "uniform", brow: "#1b1412" },
  drGrey: { skin: "#f4d2b6", top: "#fbfaf4", inner: "#5e9a58", pants: "#8a6440", shoe: "#5a3a22", sole: "#3a2414", coat: "labcoat", brow: "#f2f0ea" },
  drRose: { skin: "#8a5634", top: "#fbfaf4", inner: "#e2ae36", pants: "#3a3440", shoe: "#2a2228", sole: "#151015", coat: "labcoat", brow: "#1b1412" },
  clerk: { skin: "#e9b48a", top: "#e86a6a", pants: "#4a4a66", shoe: "#5a3a22", sole: "#3a2414", coat: "blouse", brow: "#4a2a1a" },
};

type G = CanvasRenderingContext2D;
type V = [number, number];
const path = (g: G, pts: V[], close = true) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); if (close) g.closePath(); };
const fillLine = (g: G, fill: string, w = 7) => { g.fillStyle = fill; g.fill(); g.strokeStyle = LINE; g.lineWidth = w; g.stroke(); };
const ell = (g: G, x: number, y: number, rx: number, ry: number, fill: string | null, w = 6, rot = 0) => {
  g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); } if (w > 0) { g.strokeStyle = LINE; g.lineWidth = w; g.stroke(); }
};
const limb = (g: G, pts: V[], width: number, fill: string) => { // tube with an outline
  for (const [w, c] of [[width + 13, LINE], [width, fill]] as const) {
    g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); else g.lineTo(...pts[1]);
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke();
  }
};
const shade = (c: string, k: number) => { // darken (k<0) / lighten (k>0) a hex colour
  const n = parseInt(c.slice(1), 16); const f = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

// ---------- head ----------
const HX = 300, HTOP = 150, HBOT = 472;
const eggPath = (g: G) => {
  g.beginPath(); g.moveTo(HX, HTOP);
  g.bezierCurveTo(HX + 92, HTOP, HX + 132, HTOP + 95, HX + 132, HTOP + 200);
  g.bezierCurveTo(HX + 132, HBOT - 40, HX + 88, HBOT, HX, HBOT);
  g.bezierCurveTo(HX - 88, HBOT, HX - 132, HBOT - 40, HX - 132, HTOP + 200);
  g.bezierCurveTo(HX - 132, HTOP + 95, HX - 92, HTOP, HX, HTOP); g.closePath();
};

const FACES: Record<Face, { lid: number; bL: number; bR: number; lift: number; mouth: string }> = {
  neutral: { lid: 0.42, bL: 0.05, bR: 0.05, lift: 0, mouth: "flat" },
  smug: { lid: 0.5, bL: 0.28, bR: -0.18, lift: 2, mouth: "smirk" },
  happy: { lid: 0, bL: -0.12, bR: -0.12, lift: -8, mouth: "grin" },
  shocked: { lid: -0.15, bL: 0, bR: 0, lift: -30, mouth: "o" },
  confused: { lid: 0.25, bL: 0.3, bR: -0.12, lift: -10, mouth: "wobble" },
  sly: { lid: 0.58, bL: 0.32, bR: 0.32, lift: 4, mouth: "smirk" },
};

const brow = (g: G, cx: number, cy: number, s: number, ang: number, col: string, bushy = 1) => {
  g.save(); g.translate(cx, cy); g.rotate(s * ang); g.scale(s, 1);
  g.beginPath(); g.moveTo(-34, 8);
  g.quadraticCurveTo(-30, -10 * bushy, -16, -9 * bushy); g.lineTo(-12, -16 * bushy); g.lineTo(-4, -10 * bushy); g.lineTo(4, -18 * bushy); g.lineTo(10, -10 * bushy); g.lineTo(20, -15 * bushy);
  g.quadraticCurveTo(34, -10 * bushy, 38, 2); g.quadraticCurveTo(8, -2, -34, 8); g.closePath();
  g.fillStyle = col; g.fill(); g.strokeStyle = LINE; g.lineWidth = col === "#f2f0ea" ? 4 : 3; g.stroke();
  g.restore();
};

const face = (g: G, L: Look, o: StickerOpts) => {
  const F = FACES[o.face];
  const ey = 335, ex = 54;
  // blush
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(HX + s * 92, ey + 58, 26, 14, 0, 0, Math.PI * 2); g.fillStyle = "rgba(240,118,128,0.42)"; g.fill(); }
  for (const s of [-1, 1]) {
    const cx = HX + s * ex;
    if (o.face === "happy") { // closed happy arcs
      g.beginPath(); g.arc(cx, ey + 8, 24, Math.PI * 1.12, Math.PI * 1.88); g.strokeStyle = LINE; g.lineWidth = 9; g.lineCap = "round"; g.stroke();
    } else {
      const rx = o.face === "shocked" ? 34 : 31, ry = o.face === "shocked" ? 36 : 28;
      const lid = Math.min(0.95, Math.max(F.lid, 0) + o.blink * (1 - Math.max(F.lid, 0)));
      g.save(); g.beginPath(); g.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = "#fffdf6"; g.fill(); g.clip();
      const pr = o.face === "shocked" ? 11 : 17;
      ell(g, cx + o.look * 9 + s * 2, ey + 4, pr, pr + 2, "#2a1a12", 0);
      ell(g, cx + o.look * 9 + s * 2 - 5, ey - 3, 4.5, 4.5, "#ffffff", 0);
      if (lid > 0) { g.fillStyle = L.skin; g.fillRect(cx - rx - 2, ey - ry - 2, 2 * rx + 4, 2 * ry * lid + 2); }
      g.restore();
      g.beginPath(); g.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2); g.strokeStyle = LINE; g.lineWidth = 5; g.stroke();
      // heavy upper lid line
      const ly = ey - ry + 2 * ry * Math.max(0, lid);
      g.beginPath(); g.moveTo(cx - rx - 6, ly + 4); g.quadraticCurveTo(cx, ly - 9, cx + rx + 6, ly + 2); g.strokeStyle = LINE; g.lineWidth = 10; g.lineCap = "round"; g.stroke();
      g.beginPath(); g.moveTo(cx + s * (rx + 2), ly + 2); g.lineTo(cx + s * (rx + 12), ly - 6); g.lineWidth = 5; g.stroke(); // lash flick
    }
    brow(g, cx + s * 2, ey - 56 + F.lift + (o.face === "shocked" ? -4 : 0), s, s < 0 ? F.bL : F.bR, L.brow, o.who === "robber" ? 1.2 : 1);
  }
  // nose
  ell(g, HX + 2, ey + 40, 13, 12, "#f3928a", 4);
  ell(g, HX - 3, ey + 36, 4, 3, "rgba(255,255,255,0.7)", 0);
  // moustache
  const my = ey + 80;
  if (o.who === "robber") {
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(HX, my - 12); g.quadraticCurveTo(HX + s * 22, my - 20, HX + s * 40, my - 6); g.quadraticCurveTo(HX + s * 22, my - 10, HX, my - 4); g.closePath(); g.fillStyle = "#1b1412"; g.fill(); }
  }
  // mouth
  g.lineCap = "round"; g.strokeStyle = LINE; g.lineWidth = 8;
  const m = F.mouth;
  if (m === "smile") { g.beginPath(); g.moveTo(HX - 34, my + 4); g.quadraticCurveTo(HX, my + 30, HX + 34, my + 4); g.stroke(); }
  if (m === "smirk") { g.beginPath(); g.moveTo(HX - 30, my + 10); g.quadraticCurveTo(HX + 6, my + 26, HX + 42, my - 2); g.stroke(); }
  if (m === "grin") {
    g.beginPath(); g.moveTo(HX - 44, my); g.quadraticCurveTo(HX, my + 58, HX + 44, my); g.quadraticCurveTo(HX, my + 10, HX - 44, my); g.closePath();
    g.fillStyle = "#6a1e26"; g.fill(); g.save(); g.clip(); g.fillStyle = "#fff"; g.fillRect(HX - 44, my - 4, 88, 16); ell(g, HX, my + 42, 20, 12, "#e86a7a", 0); g.restore();
    g.lineWidth = 7; g.stroke();
  }
  if (m === "flat") { g.beginPath(); g.moveTo(HX - 26, my + 10); g.quadraticCurveTo(HX, my + 16, HX + 26, my + 10); g.stroke(); }
  if (m === "o") { ell(g, HX, my + 16, 17, 22, "#6a1e26", 7); }
  if (m === "wobble") { g.beginPath(); g.moveTo(HX - 32, my + 12); g.quadraticCurveTo(HX - 16, my, HX, my + 12); g.quadraticCurveTo(HX + 16, my + 24, HX + 32, my + 8); g.stroke(); }
  if (o.face === "confused") { // sweat drop
    g.beginPath(); g.moveTo(HX + 112, ey - 70); g.quadraticCurveTo(HX + 128, ey - 40, HX + 116, ey - 32); g.quadraticCurveTo(HX + 100, ey - 36, HX + 112, ey - 70);
    g.fillStyle = "#9fd8ff"; g.fill(); g.strokeStyle = LINE; g.lineWidth = 4; g.stroke();
  }
  // glasses
  if (o.who === "drGrey") {
    for (const s of [-1, 1]) { g.beginPath(); g.arc(HX + s * ex, ey, 42, 0, Math.PI * 2); g.strokeStyle = "#6a3e1e"; g.lineWidth = 8; g.stroke(); }
    g.beginPath(); g.moveTo(HX - 12, ey - 4); g.quadraticCurveTo(HX, ey - 12, HX + 12, ey - 4); g.stroke();
  }
};

// ---------- hair & hats (drawn after the face) ----------
const hairBack = (g: G, o: StickerOpts) => {
  if (o.who === "clerk") { g.beginPath(); g.ellipse(HX, 300, 150, 190, 0, Math.PI * 0.9, Math.PI * 2.1); g.lineTo(HX + 140, 420); g.lineTo(HX - 140, 420); g.closePath(); fillLine(g, "#6a3a22"); }
};
const hairFront = (g: G, o: StickerOpts) => {
  if (o.who === "robber") {
    for (const s of [-1, 1]) { // black spikes poking out under the beanie
      path(g, [[HX + s * 112, 232], [HX + s * 152, 236], [HX + s * 128, 256], [HX + s * 156, 268], [HX + s * 128, 280], [HX + s * 146, 300], [HX + s * 120, 302]]);
      fillLine(g, "#1b1412", 5);
    }
    g.beginPath(); g.moveTo(HX - 126, 246); g.bezierCurveTo(HX - 122, 110, HX + 122, 110, HX + 126, 246); g.closePath(); fillLine(g, "#d8403a"); // beanie
    g.save(); g.clip(); g.strokeStyle = "rgba(90,10,10,0.35)"; g.lineWidth = 4; for (let x = HX - 120; x <= HX + 120; x += 20) { g.beginPath(); g.moveTo(x, 246); g.quadraticCurveTo(HX + (x - HX) * 0.5, 160, HX + (x - HX) * 0.2, 120); g.stroke(); } g.restore();
    g.beginPath(); g.roundRect(HX - 140, 222, 280, 46, 20); fillLine(g, "#c2302c"); // folded cuff
    g.save(); g.clip(); g.strokeStyle = "rgba(70,0,0,0.35)"; g.lineWidth = 4; for (let x = HX - 132; x < HX + 140; x += 14) { g.beginPath(); g.moveTo(x, 226); g.lineTo(x, 266); g.stroke(); } g.restore();
  }
  if (o.who === "officer") {
    for (const s of [-1, 1]) { path(g, [[HX + s * 126, 228], [HX + s * 136, 296], [HX + s * 118, 300], [HX + s * 106, 250]]); fillLine(g, "#1b1412", 5); }
    g.beginPath(); g.moveTo(HX - 124, 228); g.bezierCurveTo(HX - 128, 108, HX + 128, 108, HX + 124, 228); g.closePath(); fillLine(g, "#26346a");
    g.beginPath(); g.roundRect(HX - 128, 206, 256, 36, 10); fillLine(g, "#1a2450");
    g.beginPath(); g.ellipse(HX, 246, 140, 22, 0, 0, Math.PI); fillLine(g, "#121a3a");
    // gold star badge
    const sx = HX, sy = 170; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a)); } g.closePath(); fillLine(g, "#f2c43a", 4);
  }
  if (o.who === "drGrey") {
    for (const s of [-1, 1]) for (const [dx, dy, r] of [[118, 250, 30], [136, 290, 30], [128, 330, 26], [104, 222, 22]] as const) ell(g, HX + s * dx, dy, r, r * 0.9, "#c9c9cf", 5);
  }
  if (o.who === "drRose") {
    g.save(); g.beginPath(); g.rect(0, 0, 600, 258); g.clip();
    for (const [dx, dy, r] of [[0, 150, 70], [-80, 175, 60], [80, 175, 60], [-120, 225, 48], [120, 225, 48], [-40, 135, 55], [40, 135, 55]] as const) ell(g, HX + dx, dy, r, r * 0.92, "#1b1412", 5);
    g.restore();
    g.beginPath(); g.moveTo(HX - 130, 256); g.quadraticCurveTo(HX, 236, HX + 130, 256); g.strokeStyle = LINE; g.lineWidth = 5; g.stroke();
  }
  if (o.who === "clerk") {
    g.save(); g.beginPath(); g.rect(0, 0, 600, 270); g.clip(); g.beginPath(); g.ellipse(HX, 250, 150, 112, 0, Math.PI, 0); g.closePath(); fillLine(g, "#6a3a22"); g.restore();
    g.beginPath(); g.moveTo(HX - 40, 160); g.quadraticCurveTo(HX + 40, 220, HX + 120, 260); g.strokeStyle = "rgba(40,20,10,0.5)"; g.lineWidth = 5; g.stroke();
  }
};

// ---------- body ----------
const torso = (g: G, L: Look, o: StickerOpts, bob: number) => {
  const y0 = 462 + bob, y1 = 772 + bob;
  const body: V[] = [[HX - 96, y0 + 16], [HX + 96, y0 + 16], [HX + 122, y1 - 20], [HX + 112, y1], [HX - 112, y1], [HX - 122, y1 - 20]];
  g.beginPath(); g.moveTo(HX - 70, y0); g.lineTo(HX + 70, y0); g.quadraticCurveTo(HX + 104, y0 + 4, HX + 108, y0 + 40);
  g.lineTo(HX + 124, y1 - 18); g.quadraticCurveTo(HX + 124, y1, HX + 104, y1); g.lineTo(HX - 104, y1); g.quadraticCurveTo(HX - 124, y1, HX - 124, y1 - 18);
  g.lineTo(HX - 108, y0 + 40); g.quadraticCurveTo(HX - 104, y0 + 4, HX - 70, y0); g.closePath();
  void body;
  fillLine(g, L.top, 8);
  g.save(); g.clip();
  g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(HX - 130, y0, 70, y1 - y0); // soft light side
  g.fillStyle = "rgba(40,20,60,0.10)"; g.fillRect(HX + 70, y0, 70, y1 - y0); // soft shade side
  if (L.coat === "hoodie") {
    g.beginPath(); g.ellipse(HX, y0 + 4, 92, 30, 0, 0, Math.PI); g.fillStyle = shade(L.top, -0.25); g.fill(); // hood fold
    g.beginPath(); g.moveTo(HX - 74, y1 - 112); g.lineTo(HX + 74, y1 - 112); g.lineTo(HX + 90, y1 - 36); g.lineTo(HX - 90, y1 - 36); g.closePath();
    g.fillStyle = shade(L.top, -0.08); g.fill(); g.strokeStyle = LINE; g.lineWidth = 5; g.stroke();
    g.setLineDash([8, 7]); g.strokeStyle = "rgba(255,255,255,0.45)"; g.lineWidth = 3; g.beginPath(); g.moveTo(HX - 68, y1 - 104); g.lineTo(HX + 68, y1 - 104); g.stroke(); g.setLineDash([]);
    g.fillStyle = shade(L.top, -0.3); g.fillRect(HX - 124, y1 - 22, 248, 22); // waistband
  }
  if (L.coat === "uniform") {
    path(g, [[HX - 60, y0], [HX, y0 + 54], [HX + 60, y0]]); fillLine(g, "#26346a", 5); // collar
    g.strokeStyle = LINE; g.lineWidth = 4; g.beginPath(); g.moveTo(HX, y0 + 54); g.lineTo(HX, y1 - 40); g.stroke();
    for (let i = 0; i < 4; i++) ell(g, HX - 10, y0 + 86 + i * 46, 6, 6, "#f2f2f2", 3);
    for (const s of [-1, 1]) { g.beginPath(); g.roundRect(HX + s * 60 - 30, y0 + 80, 60, 50, 6); fillLine(g, shade(L.top, -0.08), 4); }
    const bx = HX - 60, by = y0 + 72; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 20, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(bx + r * Math.cos(a), by + r * Math.sin(a)); } g.closePath(); fillLine(g, "#f2c43a", 4);
    g.fillStyle = "#1a2450"; g.fillRect(HX - 130, y1 - 36, 260, 36); g.beginPath(); g.roundRect(HX - 22, y1 - 36, 44, 36, 4); fillLine(g, "#f2c43a", 4);
  }
  if (L.coat === "labcoat") {
    path(g, [[HX - 62, y0], [HX, y0 + 140], [HX + 62, y0]]); g.fillStyle = L.inner!; g.fill(); // sweater
    if (L.inner === "#e2ae36") { g.beginPath(); g.roundRect(HX - 40, y0 - 10, 80, 34, 12); fillLine(g, L.inner!, 5); }
    for (const s of [-1, 1]) { path(g, [[HX + s * 62, y0], [HX + s * 10, y0 + 140], [HX + s * 70, y0 + 98]]); fillLine(g, "#f1efe6", 5); } // lapels
    g.strokeStyle = LINE; g.lineWidth = 4; g.beginPath(); g.moveTo(HX, y0 + 140); g.lineTo(HX, y1); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.roundRect(HX + s * 70 - 32, y1 - 110, 64, 54, 6); fillLine(g, "#f1efe6", 4); }
    g.fillStyle = "#3d7fd0"; g.fillRect(HX + 46, y1 - 128, 8, 26); // pen
  }
  if (L.coat === "blouse") { path(g, [[HX - 50, y0], [HX, y0 + 40], [HX + 50, y0]]); fillLine(g, "#fbfaf4", 5); }
  g.restore();
};

const legs = (g: G, L: Look, o: StickerOpts) => {
  const sw = Math.sin(o.walk * Math.PI * 2) * 26;
  for (const s of [-1, 1]) {
    const off = s * sw, lift = Math.max(0, -Math.sin(o.walk * Math.PI * 2) * s) * 10 * (o.walk ? 1 : 0);
    const x = HX + s * 46 + off;
    limb(g, [[HX + s * 46, 760], [x, 935 - lift]], 54, L.pants);
    // shoe
    const fx = x + s * 14, fy = 958 - lift;
    g.beginPath(); g.moveTo(fx - 44, fy + 14); g.quadraticCurveTo(fx - 46, fy - 24, fx - 8, fy - 26); g.quadraticCurveTo(fx + 40, fy - 22, fx + 46, fy + 6); g.lineTo(fx + 46, fy + 14); g.closePath();
    fillLine(g, L.shoe, 6);
    g.fillStyle = L.sole; g.fillRect(fx - 44, fy + 6, 90, 9);
    if (L.lace) { g.strokeStyle = L.lace; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(fx - 22 + i * 10, fy - 20); g.lineTo(fx - 12 + i * 10, fy - 6); g.stroke(); } }
  }
};

// ---------- arms ----------
type Arm = { pts: V[]; hand: V; fist?: boolean; thumbUp?: boolean; open?: boolean; ang?: number };
const hand = (g: G, L: Look, a: Arm) => {
  const [x, y] = a.hand;
  ell(g, x, y, 24, 22, L.skin, 6, a.ang ?? 0);
  if (a.thumbUp) { g.beginPath(); g.roundRect(x - 8, y - 46, 16, 32, 8); fillLine(g, L.skin, 5); }
  else if (a.open) { for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 9, y - 18); g.lineTo(x + i * 11, y - 36); g.strokeStyle = LINE; g.lineWidth = 15; g.lineCap = "round"; g.stroke(); g.strokeStyle = L.skin; g.lineWidth = 8; g.stroke(); } }
  else { g.strokeStyle = "rgba(58,36,24,0.7)"; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 9, y - 6); g.lineTo(x + i * 9, y + 10); g.stroke(); } }
};
const sleeve = (g: G, L: Look, a: Arm) => {
  if (L.coat === "uniform") { // short sleeve, bare forearm
    const [s, e, h] = a.pts; const mid: V = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
    limb(g, [e, h], 34, L.skin);
    limb(g, [s, [e[0] * 0.75 + s[0] * 0.25, e[1] * 0.75 + s[1] * 0.25]], 46, L.top);
    void mid;
  } else {
    limb(g, a.pts, 44, L.top);
    const [e, h] = [a.pts[a.pts.length - 2], a.pts[a.pts.length - 1]]; const dx = h[0] - e[0], dy = h[1] - e[1], d = Math.hypot(dx, dy) || 1;
    const c: V = [h[0] - (dx / d) * 22, h[1] - (dy / d) * 22]; // cuff
    limb(g, [c, [h[0] - (dx / d) * 6, h[1] - (dy / d) * 6]], 46, L.coat === "hoodie" ? shade(L.top, -0.28) : L.coat === "labcoat" ? "#e6e3d8" : L.top);
  }
  hand(g, L, a);
};
const SH = (s: number, bob: number): V => [HX + s * 104, 498 + bob];
const armPose = (s: -1 | 1, pose: Pose, t: number, bob: number): Arm | null => {
  const S = SH(s, bob), R = s === 1;
  const hang: Arm = { pts: [S, [HX + s * 128, 620 + bob], [HX + s * 134, 726 + bob]], hand: [HX + s * 134, 736 + bob] };
  switch (pose) {
    case "hips": return { pts: [S, [HX + s * 196, 610 + bob], [HX + s * 128, 690 + bob]], hand: [HX + s * 124, 694 + bob], ang: 0.4 * s };
    case "handsUp": return { pts: [S, [HX + s * 176, 420 + bob], [HX + s * 172, 300 + bob]], hand: [HX + s * 172, 292 + bob], open: true };
    case "wave": if (!R) return hang; { const w = Math.sin(t * 0.5) * 18; return { pts: [S, [HX + 186, 440 + bob], [HX + 196 + w, 330 + bob]], hand: [HX + 196 + w, 320 + bob], open: true }; }
    case "knock": if (!R) return hang; { const k = Math.abs(Math.sin(t * 0.9)) * 14; return { pts: [S, [HX + 190, 560 + bob], [HX + 214 + k, 470 + bob]], hand: [HX + 216 + k, 462 + bob] }; }
    case "thumbs": if (!R) return hang; return { pts: [S, [HX + 196, 520 + bob], [HX + 190, 420 + bob]], hand: [HX + 190, 412 + bob], thumbUp: true };
    case "point": if (!R) return hang; return { pts: [S, [HX + 180, 430 + bob], [HX + 200, 300 + bob]], hand: [HX + 200, 292 + bob], open: true };
    case "lemonUp": if (!R) return hang; return { pts: [S, [HX + 190, 560 + bob], [HX + 172, 432 + bob]], hand: [HX + 170, 424 + bob] };
    case "rub": if (!R) return hang; { const hx = HX + 104 + Math.cos(t * 0.4) * 9, hy = 392 + Math.sin(t * 0.4) * 12; return { pts: [S, [HX + 196, 560 + bob], [hx + 18, hy + 22]], hand: [hx + 16, hy + 20] }; }
    case "tablet": return { pts: [S, [HX + s * 150, 610 + bob], [HX + s * 112, 640 + bob]], hand: [HX + s * 112, 640 + bob] };
    default: return hang;
  }
};

const lemon = (g: G, x: number, y: number, r: number, rot: number) => {
  g.save(); g.translate(x, y); g.rotate(rot);
  ell(g, r * 1.2, 0, r * 0.22, r * 0.2, "#f2c624", 5);
  ell(g, 0, 0, r * 1.25, r, "#f8d63c", 6);
  ell(g, -r * 0.35, -r * 0.4, r * 0.45, r * 0.18, "rgba(255,250,200,0.85)", 0, -0.2);
  g.beginPath(); g.ellipse(-r * 0.9, -r * 0.75, r * 0.45, r * 0.2, -0.5, 0, Math.PI * 2); fillLine(g, "#69a832", 4);
  g.restore();
};
const tablet = (g: G, o: StickerOpts, bob: number) => {
  const cx = HX, cy = 600 + bob, w = 120, h = 86;
  g.beginPath(); g.roundRect(cx - w, cy - h, 2 * w, 2 * h, 16); fillLine(g, "#2a2630", 7);
  const v = o.tvOn ?? 1; g.beginPath(); g.roundRect(cx - w + 12, cy - h + 12, 2 * w - 24, 2 * h - 24, 8); g.fillStyle = `rgb(${Math.round(60 + 110 * v)},${Math.round(70 + 130 * v)},${Math.round(80 + 140 * v)})`; g.fill();
  if (v > 0.5) { // security still of the robber: red beanie, moustache, grin
    g.save(); g.beginPath(); g.roundRect(cx - w + 12, cy - h + 12, 2 * w - 24, 2 * h - 24, 8); g.clip();
    g.fillStyle = "#c9b48a"; g.fillRect(cx - w, cy + 30, 2 * w, 60);
    g.beginPath(); g.ellipse(cx, cy + 6, 40, 46, 0, 0, Math.PI * 2); fillLine(g, "#f6cfaa", 4);
    g.beginPath(); g.moveTo(cx - 40, cy - 4); g.bezierCurveTo(cx - 38, cy - 60, cx + 38, cy - 60, cx + 40, cy - 4); g.closePath(); fillLine(g, "#d8403a", 4);
    ell(g, cx - 14, cy + 6, 5, 5, "#2a1a12", 0); ell(g, cx + 14, cy + 6, 5, 5, "#2a1a12", 0);
    g.beginPath(); g.moveTo(cx - 14, cy + 30); g.quadraticCurveTo(cx, cy + 40, cx + 14, cy + 30); g.strokeStyle = LINE; g.lineWidth = 4; g.stroke();
    ell(g, cx - w + 30, cy - h + 30, 7, 7, "#e8322a", 0);
    g.restore();
  }
};

// ---------- full character ----------
export function drawSticker(out: G, scratch: HTMLCanvasElement, o: StickerOpts) {
  const L = CAST[o.who];
  const g = scratch.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, scratch.width, scratch.height);
  const k = scratch.width / 600; g.setTransform(k, 0, 0, k, 0, 0);
  g.lineJoin = "round"; g.lineCap = "round";
  const bob = o.walk ? -Math.abs(Math.sin(o.walk * Math.PI * 2)) * 10 : 0;
  const late = o.pose === "lemonUp" || o.pose === "rub" || o.pose === "tablet";
  const arms = ([-1, 1] as const).map((s) => armPose(s, o.pose, o.t, bob));
  legs(g, L, o);
  // back arms (normal poses are drawn behind the head but in front of the body)
  torso(g, L, o, bob);
  if (!late) { for (const a of arms) if (a) sleeve(g, L, a); } else if (o.pose !== "tablet") sleeve(g, L, arms[0]!);
  g.save(); g.translate(0, bob);
  hairBack(g, o);
  eggPath(g); g.fillStyle = L.skin; g.fill();
  g.save(); eggPath(g); g.clip(); // soft cheek/jaw shading
  const gr = g.createRadialGradient(HX - 40, 260, 40, HX, 330, 220); gr.addColorStop(0, "rgba(255,255,255,0.18)"); gr.addColorStop(1, "rgba(150,60,40,0.16)"); g.fillStyle = gr; g.fillRect(0, 100, 600, 400); g.restore();
  eggPath(g); g.strokeStyle = LINE; g.lineWidth = 9; g.stroke();
  // ears
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(HX + s * 132, 350, 14, 22, 0, s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, s < 0 ? Math.PI * 1.5 : Math.PI * 0.5); fillLine(g, L.skin, 6); }
  face(g, L, o);
  hairFront(g, o);
  g.restore();
  if (o.pose === "tablet") { tablet(g, o, bob); for (const a of arms) if (a) sleeve(g, L, a); }
  if (o.pose === "lemonUp") { lemon(g, HX + 176, 384 + bob, 30, -0.4); sleeve(g, L, arms[1]!); }
  if (o.pose === "rub") { const a = arms[1]!; lemon(g, a.hand[0] - 14, a.hand[1] - 22, 28, 0.5); sleeve(g, L, a); }

  // sticker border: dilate the silhouette in white, then lay the drawing on top
  out.setTransform(1, 0, 0, 1, 0, 0); out.clearRect(0, 0, out.canvas.width, out.canvas.height);
  const r = 9 * k;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; out.drawImage(scratch, Math.cos(a) * r, Math.sin(a) * r); }
  out.globalCompositeOperation = "source-in"; out.fillStyle = "#fffdf8"; out.fillRect(0, 0, out.canvas.width, out.canvas.height);
  out.globalCompositeOperation = "source-over"; out.drawImage(scratch, 0, 0);
}
