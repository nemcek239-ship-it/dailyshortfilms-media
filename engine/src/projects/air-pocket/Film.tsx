import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { blinkAt, Captions, CAPTION_FONT, clamp01, eio, eout, Figure, FigureProps, INK, keys, lerp, mix, pop, ramp, rnd, ShotDef, Shots, Sfx, Soundtrack, VH, VW } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "The Air Pocket" (9:16). True survival story: 26 May 2013, the tugboat Jascon-4 capsizes in Atlantic swells off Nigeria at 4:50 a.m.
// The cook (you, teal) ends up in a small toilet off an officer's cabin with a pocket of air, ~30 m down, in his underpants, no food or water.
// 12 men aboard, he is the only survivor. After ~60 hours, divers searching for bodies break in; he taps one of them.
// Named in narration only: Harrison Okene (the figure is our generic teal hero, no likeness). Source: Reuters (Joe Brock), 12 June 2013.
// Acted out: the galley clock reads 4:50; the tug rolls over on a swell; water floods the galley, the lamp dies; an upside-down toilet
// on the ceiling + a bubble of air above the water; a buoy line with a "30 m" tag; 12 lit portholes going dark until one is left;
// surface light cycling day/night/day; hammer rings on the hull; a diver's torch beam; your hand taps the diver's shoulder.
// Key frames: 4:50 f22 · tugboat f105 · rolls over f157–169 · Water floods f194 · darkness f251 · toilet f319 · air f367 ·
// Thirty metres f386 · underwear f448 · No food f471 · No water f500 · Twelve men f531 · Hours pass f593 · full day f640 · two f683 ·
// hammering f737 · light f785 · diver f827 · searching for bodies f849–866 · reach out f899 · tap f932 · Harrison Okene f959 ·
// sixty hours f1008 · Could you have held on f1075–1097.

export const FILM_FRAMES = VOICE_END + 62; // 1167

export const SFX: Sfx[] = [
  [6, "sfx_tick", 0.22], [22, "sfx_ding", 0.18], [134, "sfx_whoosh", 0.25], [160, "sfx_slam", 0.35], [176, "sfx_thud", 0.4],
  [192, "sfx_whoosh", 0.3], [214, "sfx_thud", 0.25], [248, "sfx_flicker", 0.3], [252, "sfx_thud", 0.2],
  [348, "sfx_pop", 0.3], [383, "sfx_whoosh", 0.22], [398, "sfx_reveal_hit", 0.3], [471, "sfx_tick", 0.2], [500, "sfx_tick", 0.2],
  [531, "sfx_whoosh", 0.18], [600, "sfx_flicker", 0.15], [590, "sfx_tick", 0.22], [632, "sfx_tick", 0.22], [674, "sfx_tick", 0.22],
  [737, "sfx_thud", 0.5], [750, "sfx_thud", 0.5], [762, "sfx_thud", 0.5], [783, "sfx_flicker", 0.3], [825, "sfx_whoosh", 0.22],
  [932, "sfx_grab", 0.45], [936, "sfx_reveal_hit", 0.3], [957, "sfx_whoosh", 0.22], [1008, "sfx_sparkle", 0.3], [1073, "sfx_whoosh", 0.18], [1098, "sfx_ding", 0.22],
];

// palette: a dark sea world; ONE light per shot (galley lamp, moon, the faint glow of the water, the diver's torch). You = teal, diver = orange.
const TEAL = "#1fb3a3", ORANGE = "#ff8a2a", HULL = "#8a3424", CABIN = "#e9e4d6";
const WATER = "#0d3a4a", DEEP = "#04131c", GLOW = "#6fe3d8";
const GROUND = 1500;

const Cam: React.FC<{ k?: number; cx?: number; cy?: number; rot?: number; children: React.ReactNode }> = ({ k = 1, cx = VW / 2, cy = VH / 2, rot = 0, children }) => (
  <g transform={`translate(${VW / 2} ${VH / 2}) rotate(${rot}) translate(${-cx * k} ${-cy * k}) scale(${k})`}>{children}</g>
);
const Hand: React.FC<{ F: number; amt?: number; children: React.ReactNode }> = ({ F, amt = 1, children }) => {
  const x = (Math.sin(F * 0.033) * 5 + Math.sin(F * 0.081 + 1) * 3) * amt, y = (Math.sin(F * 0.041 + 2) * 4 + Math.sin(F * 0.093) * 3) * amt;
  const r = (Math.sin(F * 0.029 + 3) * 0.2 + Math.sin(F * 0.063) * 0.07) * amt;
  return <g transform={`translate(${x} ${y}) rotate(${r} ${VW / 2} ${VH / 2})`}>{children}</g>;
};
const shake = (F: number, at: number, amp = 22) => (F < at || F > at + 14 ? 0 : amp * Math.exp(-(F - at) / 4) * Math.cos(((F - at) / 5) * Math.PI * 2));
const Shake: React.FC<{ F: number; at: number[]; amp?: number; children: React.ReactNode }> = ({ F, at, amp = 20, children }) => {
  const s = at.reduce((acc, a) => acc + shake(F, a, amp), 0);
  return <g transform={`translate(${s} ${s * 0.35})`}>{children}</g>;
};
const Bubbles: React.FC<{ F: number; n?: number; x0?: number; w?: number; y0?: number; y1?: number; seed?: string; op?: number }> = ({ F, n = 26, x0 = 0, w = VW, y0 = 0, y1 = VH, seed = "b", op = 0.35 }) => (
  <g>{Array.from({ length: n }, (_, i) => {
    const h = y1 - y0, x = x0 + rnd(seed + "x" + i) * w + Math.sin(F * 0.06 + i) * 10;
    const y = y1 - ((rnd(seed + "y" + i) * h + F * (1.2 + rnd(seed + "v" + i) * 1.6)) % h);
    return <circle key={i} cx={x} cy={y} r={3 + rnd(seed + "r" + i) * 7} fill="none" stroke="#bff3ff" strokeWidth={3} opacity={op} />;
  })}</g>
);
const WaterSurface: React.FC<{ F: number; y: number; x0?: number; x1?: number; amp?: number }> = ({ F, y, x0 = -800, x1 = VW + 800, amp = 10 }) => {
  const pts: string[] = [];
  for (let x = x0; x <= x1; x += 40) pts.push(`${x},${y + Math.sin(x * 0.012 + F * 0.12) * amp + Math.sin(x * 0.03 - F * 0.08) * amp * 0.4}`);
  return <path d={`M ${pts.join(" L ")}`} fill="none" stroke="#9fe8f0" strokeWidth={6} opacity={0.8} />;
};
const WaterBody: React.FC<{ F: number; y: number; color?: string; op?: number; x0?: number; x1?: number; amp?: number }> = ({ F, y, color = WATER, op = 0.72, x0 = -800, x1 = VW + 800, amp = 10 }) => {
  const pts: string[] = [];
  for (let x = x0; x <= x1; x += 40) pts.push(`${x},${y + Math.sin(x * 0.012 + F * 0.12) * amp + Math.sin(x * 0.03 - F * 0.08) * amp * 0.4}`);
  return <g><path d={`M ${x0},${VH + 900} L ${pts.join(" L ")} L ${x1},${VH + 900} Z`} fill={color} opacity={op} /><WaterSurface F={F} y={y} x0={x0} x1={x1} amp={amp} /></g>;
};

// ---------- sets ----------
// the galley at 4:50 a.m.: a hanging lamp (the light), a porthole on the black swell, a digital wall clock, a stove with a pot
const Galley: React.FC<{ F: number; tilt?: number; water?: number; dark?: number; children?: React.ReactNode }> = ({ F, tilt = 0, water = 0, dark = 0, children }) => {
  const sw = Math.sin(F * 0.06) * (8 + Math.abs(tilt) * 0.4) - tilt;
  const lampOn = dark < 0.5;
  return (
    <g>
      <rect x={-1200} y={-1200} width={VW + 2400} height={VH + 2400} fill="#1a1512" />
      <g transform={`rotate(${tilt} 540 1000)`}>
        <rect x={-600} y={-400} width={VW + 1200} height={GROUND + 400} fill="#2a211b" />
        {Array.from({ length: 12 }, (_, i) => <rect key={i} x={-600 + i * 190} y={-400} width={6} height={GROUND + 400} fill="#211a15" />)}
        {/* porthole: the black sea heaving outside */}
        <g transform="translate(790 560)">
          <circle r={130} fill="#5d5650" stroke={INK} strokeWidth={8} />
          <clipPath id="porth"><circle r={100} /></clipPath>
          <g clipPath="url(#porth)">
            <rect x={-110} y={-110} width={220} height={220} fill="#0b1422" />
            <path d={`M -120,${10 + Math.sin(F * 0.07) * 40} Q 0,${-30 + Math.sin(F * 0.07 + 1) * 50} 120,${10 + Math.sin(F * 0.07 + 2) * 40} L 120,120 L -120,120 Z`} fill="#123248" />
          </g>
          <circle r={100} fill="none" stroke={INK} strokeWidth={8} />
          {[0, 1, 2, 3, 4, 5].map((k) => <circle key={k} cx={Math.cos(k) * 116} cy={Math.sin(k) * 116} r={7} fill={INK} />)}
        </g>
        {/* wall clock: the only text */}
        <g transform="translate(250 470)">
          <rect x={-130} y={-70} width={260} height={140} rx={14} fill="#3b3631" stroke={INK} strokeWidth={8} />
          <rect x={-104} y={-48} width={208} height={96} rx={8} fill="#140c08" />
          <text x={0} y={30} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={74} fill={lampOn ? "#ff9b4a" : "#3a2010"}>4:50</text>
        </g>
        {/* the stove and a pot */}
        <rect x={-600} y={1220} width={VW + 1200} height={VH} fill="#3a3029" stroke={INK} strokeWidth={8} />
        <rect x={-600} y={1196} width={VW + 1200} height={34} fill="#4a3f36" stroke={INK} strokeWidth={7} />
        <g transform="translate(760 1196)">
          <path d="M -110,0 L -96,-120 L 96,-120 L 110,0 Z" fill="#8c8f95" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
          <rect x={-124} y={-140} width={248} height={26} rx={10} fill="#a6a9ae" stroke={INK} strokeWidth={6} />
          {lampOn && [0, 1, 2].map((k) => <path key={k} d={`M ${-40 + k * 40},-150 q -14,-30 0,-60 q 14,-30 0,-60`} fill="none" stroke="#fff" strokeWidth={5} opacity={0.18 + 0.1 * Math.sin(F * 0.1 + k)} transform={`translate(0 ${-((F * 1.2 + k * 30) % 40)})`} />)}
        </g>
      </g>
      {children}
      {/* hanging lamp: hangs from the ceiling, swings with the sea */}
      <g transform={`translate(540 -200) rotate(${sw})`}>
        <path d="M 0,0 L 0,330" stroke={INK} strokeWidth={6} />
        <path d="M -70,330 Q 0,280 70,330 L 50,370 L -50,370 Z" fill="#6a5a3a" stroke={INK} strokeWidth={6} />
        <circle cx={0} cy={378} r={22} fill={lampOn ? "#ffe0a0" : "#3a3020"} stroke={INK} strokeWidth={5} />
        {lampOn && <path d="M -50,370 L -460,1800 L 460,1800 L 50,370 Z" fill="#ffd38a" opacity={0.1 * (1 - dark * 2) * (0.85 + 0.15 * (rnd("lf" + Math.floor(F / 3)) > 0.2 ? 1 : 0))} style={{ mixBlendMode: "screen" }} />}
      </g>
      {water > 0 && <WaterBody F={F} y={lerp(1900, 700, water)} amp={18} />}
      {water > 0 && <Bubbles F={F} y0={lerp(1900, 700, water)} y1={1900} seed="gw" />}
      {dark > 0 && <rect x={-1200} y={-1200} width={VW + 2400} height={VH + 2400} fill="#020406" opacity={dark} />}
    </g>
  );
};
// the night sea outside: moon (the light), a heavy swell, the tug riding it
const Tug: React.FC<{ x: number; y: number; rot: number; s?: number; lit?: boolean }> = ({ x, y, rot, s = 1, lit = true }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M -300,-40 L 300,-40 Q 290,60 220,90 L -240,90 Q -300,40 -300,-40 Z" fill={HULL} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    <path d="M -300,-10 L 300,-10" stroke="#f2efe6" strokeWidth={10} />
    <rect x={-170} y={-170} width={250} height={130} fill={CABIN} stroke={INK} strokeWidth={8} />
    <rect x={-120} y={-260} width={150} height={90} fill={CABIN} stroke={INK} strokeWidth={8} />
    {[-140, -80, -20].map((wx) => <rect key={wx} x={wx} y={-140} width={40} height={36} fill={lit ? "#ffcf7a" : "#2a3040"} stroke={INK} strokeWidth={5} />)}
    <rect x={-90} y={-240} width={90} height={40} fill={lit ? "#ffcf7a" : "#2a3040"} stroke={INK} strokeWidth={5} />
    <rect x={120} y={-120} width={40} height={80} fill="#3b3631" stroke={INK} strokeWidth={6} />
    <path d="M -40,-260 L -40,-340" stroke={INK} strokeWidth={8} />
  </g>
);
const NightSea: React.FC<{ F: number; children?: React.ReactNode }> = ({ F, children }) => (
  <g>
    <rect x={-1000} y={-1000} width={VW + 2000} height={VH + 2000} fill="#081120" />
    {Array.from({ length: 50 }, (_, i) => <circle key={i} cx={rnd("sx" + i) * VW} cy={rnd("sy" + i) * 800} r={1.5 + rnd("sr" + i) * 2} fill="#fff" opacity={0.25 + 0.4 * Math.abs(Math.sin(F * 0.04 + i))} />)}
    <circle cx={820} cy={330} r={70} fill="#e8eef7" /><circle cx={820} cy={330} r={170} fill="#e8eef7" opacity={0.08} />
    <path d="M 820,400 L 600,1100 L 1040,1100 Z" fill="#e8eef7" opacity={0.05} />
    {children}
    {/* the swell in front */}
    {(() => { const pts: string[] = []; for (let x = -600; x <= VW + 600; x += 30) pts.push(`${x},${1080 + Math.sin(x * 0.006 + F * 0.05) * 70 + Math.sin(x * 0.02 - F * 0.1) * 14}`);
      return <path d={`M -600,${VH + 900} L ${pts.join(" L ")} L ${VW + 600},${VH + 900} Z`} fill="#12324a" stroke="#8fc6e0" strokeWidth={6} />; })()}
    {Array.from({ length: 30 }, (_, i) => { const x = (rnd("rx" + i) * VW + F * 6) % VW, y = (rnd("ry" + i) * VH + F * 22) % VH; return <path key={i} d={`M ${x},${y} l -8,26`} stroke="#9fb8d0" strokeWidth={3} opacity={0.35} />; })}
  </g>
);
// the flooded toilet, upside down: the bowl hangs from the "ceiling" (the old floor), the air pocket sits under it, the water glows faintly
const Pocket: React.FC<{ F: number; wl?: number; children?: React.ReactNode; front?: React.ReactNode; torch?: React.ReactNode }> = ({ F, wl = 960, children, front, torch }) => (
  <g>
    <rect x={-1000} y={-1000} width={VW + 2000} height={VH + 2000} fill="#05090b" />
    <rect x={-400} y={200} width={VW + 800} height={VH} fill="#1b2624" />
    {Array.from({ length: 9 }, (_, i) => <rect key={i} x={-400 + i * 220} y={200} width={8} height={VH} fill="#141d1c" />)}
    {Array.from({ length: 8 }, (_, i) => <rect key={"h" + i} x={-400} y={200 + i * 200} width={VW + 800} height={6} fill="#141d1c" />)}
    {/* the ceiling = the old floor, with the toilet bowl hanging upside down */}
    <rect x={-400} y={120} width={VW + 800} height={110} fill="#2d3634" stroke={INK} strokeWidth={8} />
    <g transform="translate(760 230) scale(1 -1)">
      <path d="M -70,0 L -60,-110 L 60,-110 L 70,0 Z" fill="#e9eef0" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <path d="M -130,-110 Q -130,-250 0,-250 Q 130,-250 130,-110 Z" fill="#e9eef0" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <ellipse cx={0} cy={-118} rx={110} ry={20} fill="#c9d0d3" stroke={INK} strokeWidth={6} />
    </g>
    {/* the upside-down washbasin */}
    <g transform="translate(250 230)"><path d="M -110,0 L 110,0 Q 100,90 0,96 Q -100,90 -110,0 Z" fill="#e9eef0" stroke={INK} strokeWidth={7} /></g>
    {torch}
    {children}
    <WaterBody F={F} y={wl} color={WATER} op={0.78} amp={7} />
    <Bubbles F={F} y0={wl + 20} y1={1900} seed="pk" op={0.25} />
    {/* the faint glow of the water: the only light */}
    <ellipse cx={540} cy={wl + 40} rx={700} ry={140} fill={GLOW} opacity={0.08 + 0.03 * Math.sin(F * 0.08)} filter="url(#soft)" />
    {front}
  </g>
);
// the deep: surface far above, the overturned tug on the seabed, a buoy line with the depth tag
const Deep: React.FC<{ F: number; day?: number; tag?: number; ports?: number; bubble?: number; rings?: number[]; children?: React.ReactNode }> = ({ F, day = 0.3, tag = 0, ports = 0, bubble = 1, rings = [], children }) => {
  const surf = mix("#0a2a3d", "#3aa6c8", day);
  return (
    <g>
      <rect x={-1000} y={-1000} width={VW + 2000} height={VH + 2000} fill={DEEP} />
      <linearGradient id="deepg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={surf} /><stop offset="0.6" stopColor={DEEP} /></linearGradient>
      <rect x={-1000} y={100} width={VW + 2000} height={1400} fill="url(#deepg)" />
      <WaterSurface F={F} y={110} amp={8} />
      {/* sun or moon shafts from the surface */}
      {[200, 460, 760].map((x, k) => <path key={k} d={`M ${x},110 L ${x - 120},1300 L ${x + 40},1300 L ${x + 90},110 Z`} fill={mix("#7fd3ee", "#fff6d8", day)} opacity={0.04 + 0.08 * day * (0.7 + 0.3 * Math.sin(F * 0.05 + k))} />)}
      {/* buoy line + depth tag */}
      <g>
        <ellipse cx={880} cy={104} rx={40} ry={22} fill={ORANGE} stroke={INK} strokeWidth={6} />
        <path d={`M 880,124 Q ${880 + Math.sin(F * 0.03) * 20},700 860,1250`} stroke="#c9c2b0" strokeWidth={5} fill="none" />
        {tag > 0.01 && <g transform={`translate(868 700) scale(${tag})`}>
          <rect x={-90} y={-46} width={180} height={92} rx={12} fill="#f2e8c8" stroke={INK} strokeWidth={7} />
          <text x={0} y={24} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={64} fill={INK}>30 m</text>
        </g>}
      </g>
      {/* seabed */}
      <path d="M -800,1290 Q 300,1240 1880,1300 L 1880,2900 L -800,2900 Z" fill="#1d2a26" stroke={INK} strokeWidth={7} />
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M ${40 + i * 110},1300 q 10,-60 -6,-110 q 20,40 18,110`} fill="#24443a" stroke={INK} strokeWidth={4} transform={`rotate(${Math.sin(F * 0.05 + i) * 6} ${40 + i * 110} 1300)`} />)}
      {/* the overturned tug */}
      <g transform="translate(460 1150) rotate(178)">
        <path d="M -330,-40 L 330,-40 Q 320,70 240,100 L -260,100 Q -330,50 -330,-40 Z" fill={mix(HULL, "#000", 0.1)} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
        <rect x={-190} y={-180} width={280} height={140} fill={mix(CABIN, "#000", 0.3)} stroke={INK} strokeWidth={8} />
        {/* 12 portholes along the hull: the crew */}
        {Array.from({ length: 12 }, (_, i) => {
          const on = ports > 0 && (i === 7 ? 1 : clamp01(1 - ramp(F, ports + i * 3, ports + i * 3 + 4)));
          return <circle key={i} cx={-275 + i * 50} cy={30} r={15} fill={mix("#141c22", "#ffcf7a", on || 0)} stroke={INK} strokeWidth={4} />;
        })}
      </g>
      {/* the air pocket glowing inside the hull */}
      {bubble > 0.01 && <g opacity={bubble}><circle cx={580} cy={1150} r={30 + 4 * Math.sin(F * 0.1)} fill={GLOW} opacity={0.35} filter="url(#soft)" /><circle cx={580} cy={1150} r={10} fill={GLOW} opacity={0.8} /></g>}
      {rings.map((r0, k) => { const t = ramp(F, r0, r0 + 20); return t > 0 && t < 1 ? <circle key={k} cx={300} cy={1080} r={20 + t * 220} fill="none" stroke="#bff3ff" strokeWidth={8 * (1 - t)} opacity={1 - t} /> : null; })}
      {children}
      <Bubbles F={F} n={18} seed="dp" op={0.2} />
    </g>
  );
};

// ---------- cast ----------
type P = Partial<FigureProps> & { x: number; y: number };
const You: React.FC<P> = (p) => <Figure coat={TEAL} hair="tuft" {...p} />;
// the diver: orange suit, a yellow helmet ring and a head torch, drawn swimming (rotated)
const Diver: React.FC<P & { rot?: number; beam?: number }> = ({ rot = 0, beam = 0, ...p }) => {
  const s = p.s ?? 1, headY = -352;
  return (
    <g transform={`rotate(${rot} ${p.x} ${p.y + headY * s * 0.5})`}>
      {beam > 0.01 && <path d={`M ${p.x + 40 * s * (p.facing ?? 1)},${p.y + (headY - 20) * s} L ${p.x + 1400 * (p.facing ?? 1)},${p.y + (headY - 380) * s} L ${p.x + 1400 * (p.facing ?? 1)},${p.y + (headY + 420) * s} Z`} fill="#fff2c0" opacity={0.16 * beam} style={{ mixBlendMode: "screen" }} />}
      <Figure coat={ORANGE} hair="none" {...p} />
      <g transform={`translate(${p.x} ${p.y + headY * s}) scale(${s * (p.facing ?? 1)} ${s})`}>
        <circle r={78} fill="none" stroke="#f2c230" strokeWidth={16} />
        <circle r={78} fill="none" stroke={INK} strokeWidth={4} />
        <rect x={34} y={-92} width={44} height={30} rx={6} fill="#3b3631" stroke={INK} strokeWidth={5} />
        <circle cx={74} cy={-77} r={11} fill="#fff6c8" />
        <path d="M -78,10 L -110,40 L -110,180" stroke="#2a2a2a" strokeWidth={12} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
};

// ---------- shots ----------
const SHOTS: ShotDef[] = [
  // A · "It's 4:50 in the morning. You're the cook on a tugboat…" the galley, lamp swinging, the clock reads 4:50
  { from: 0, to: 134, z0: 1.0, z1: 1.08, fx: 540, fy: 900, render: (f) => {
    const F = f;
    return (
      <Hand F={F}><Cam k={1.0} cx={540} cy={960}>
        <Galley F={F}>
          <You x={420} y={GROUND - 260} s={1.5} mood="neutral" look={[14, -4]} headTilt={-4} blink={blinkAt(F, 1)} armR={keys(F, [[0, 60], [60, 75], [100, 60]])} elbowR={30}
            holdR={<g transform="rotate(-20)"><path d="M 0,0 L 0,-120" stroke="#8a6a44" strokeWidth={10} strokeLinecap="round" /><ellipse cx={0} cy={-130} rx={24} ry={14} fill="#a6a9ae" stroke={INK} strokeWidth={5} /></g>} />
        </Galley>
      </Cam></Hand>
    );
  } },
  // B · "…and the ship rolls over." Outside: the tug climbs a swell and rolls onto its back
  { from: 134, to: 192, z0: 1.0, z1: 1.06, fx: 540, fy: 1000, render: (f) => {
    const F = f + 134;
    const rot = keys(F, [[134, -4], [150, 14], [172, 150], [190, 176]]);
    const y = keys(F, [[134, 990], [150, 960], [172, 1030], [190, 1090]]);
    return (
      <Hand F={F}><Shake F={F} at={[160, 176]} amp={20}><Cam k={1.05} cx={540} cy={980}>
        <NightSea F={F}><Tug x={520 + Math.sin(F * 0.05) * 10} y={y} rot={rot} s={1.0} lit={F < 168} /></NightSea>
      </Cam></Shake></Hand>
    );
  } },
  // C · "Water floods in. Total darkness." The galley is on its side, water rushing up, the lamp dies
  { from: 192, to: 282, z0: 1.0, z1: 1.07, fx: 540, fy: 1000, render: (f) => {
    const F = f + 192;
    const water = eout(ramp(F, 194, 250)) * 0.8;
    const dark = ramp(F, 250, 256) * 0.92;
    const fl = F > 240 && F < 250 && rnd("fl" + F) > 0.5 ? 0.6 : 0;
    return (
      <Hand F={F} amt={1.4}><Shake F={F} at={[214, 252]} amp={16}><Cam k={1.05} cx={540} cy={960} rot={-14}>
        <Galley F={F} tilt={0} water={water} dark={Math.max(dark, fl)}>
          <You x={400} y={GROUND - 200} s={1.5} mood="surprised" look={[-8, -16]} headTilt={10} blink={blinkAt(F, 2)} armL={keys(F, [[192, 40], [210, 150]])} armR={keys(F, [[192, 60], [212, 160]])} elbowR={-20} bob={keys(F, [[192, 0], [240, -260]])} />
        </Galley>
      </Cam></Shake></Hand>
    );
  } },
  // D · "You end up in a tiny toilet… with a pocket of air." The upside-down toilet; you bob up into the air pocket and gasp
  { from: 282, to: 383, z0: 1.0, z1: 1.08, fx: 540, fy: 850, render: (f) => {
    const F = f + 282;
    const up = eout(ramp(F, 340, 362));
    return (
      <Hand F={F}><Cam k={1.0} cx={540} cy={940}>
        <Pocket F={F} wl={980}>
          <You x={500} y={lerp(1650, 1420, up) + Math.sin(F * 0.09) * 8} s={1.5} mood={F > 360 ? "worried" : "surprised"} look={[0, -18]} headTilt={-4} blink={blinkAt(F, 3)} armL={150} elbowL={20} armR={140} elbowR={30} />
        </Pocket>
        {pop(F, 362, 8) > 0 && F < 383 && <g opacity={1 - ramp(F, 368, 382)}>{[0, 1, 2].map((k) => <circle key={k} cx={500 + (k - 1) * 40} cy={980 - 40 - ramp(F, 362, 382) * 100 - k * 20} r={10} fill="none" stroke="#bff3ff" strokeWidth={4} />)}</g>}
      </Cam></Hand>
    );
  } },
  // E · "Thirty metres down." Pull out: the overturned tug on the seabed, the buoy line's tag reads 30 m
  { from: 383, to: 431, z0: 1.0, z1: 1.05, fx: 540, fy: 900, render: (f) => {
    const F = f + 383;
    return <Hand F={F} amt={0.6}><Shake F={F} at={[398]} amp={10}><Cam k={1.0} cx={540} cy={900}><Deep F={F} tag={pop(F, 390, 10)} day={0.1} /></Cam></Shake></Hand>;
  } },
  // F · "Only your underwear. No food. No water." Close: you shiver in the pocket; an empty tin cup drifts past, then floats upside down
  { from: 431, to: 529, z0: 1.0, z1: 1.08, fx: 540, fy: 900, render: (f) => {
    const F = f + 431;
    const shiv = Math.sin(F * 1.7) * 3;
    return (
      <Hand F={F} amt={0.7}><Cam k={1.5} cx={540} cy={860}>
        <Pocket F={F} wl={980} front={<g>
          {/* empty tin cup on the water */}
          <g transform={`translate(${keys(F, [[465, 1100], [520, 760]])} ${975 + Math.sin(F * 0.12) * 6}) rotate(${keys(F, [[495, 0], [505, 180]])})`}>
            <path d="M -34,-50 L 34,-50 L 28,10 L -28,10 Z" fill="#b8bcc2" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
            <path d="M 34,-36 q 26,4 22,22 q -4,12 -24,8" fill="none" stroke={INK} strokeWidth={6} />
          </g>
        </g>}>
          <You x={500 + shiv} y={1420} s={1.5} mood="sad" look={[keys(F, [[460, 0], [480, 18], [520, 14]]), 4]} headTilt={-6 + shiv} blink={blinkAt(F, 4)} armL={150} elbowL={20} armR={30} elbowR={60} sweat={ramp(F, 500, 515)} />
        </Pocket>
      </Cam></Hand>
    );
  } },
  // G · "Twelve men were on board." The hull's twelve lit portholes go dark one by one; one stays
  { from: 529, to: 590, z0: 1.0, z1: 1.1, fx: 460, fy: 1150, render: (f) => {
    const F = f + 529;
    return <Hand F={F} amt={0.6}><Cam k={1.5} cx={470} cy={1080}><Deep F={F} day={0.05} ports={545} bubble={0} /></Cam></Hand>;
  } },
  // H · "Hours pass. Then a full day…" The surface far above turns from night to day and back, the air bubble glows on
  { from: 590, to: 674, z0: 1.0, z1: 1.06, fx: 540, fy: 900, render: (f) => {
    const F = f + 590;
    const day = 0.5 - 0.5 * Math.cos(((F - 590) / 60) * Math.PI * 2);
    return <Hand F={F} amt={0.5}><Cam k={1.0} cx={540} cy={900}><Deep F={F} day={day} /></Cam></Hand>;
  } },
  // I · "Then two." Close: you, eyes heavy, chin at the water line
  { from: 674, to: 709, z0: 1.0, z1: 1.06, fx: 540, fy: 900, render: (f) => {
    const F = f + 674;
    return (
      <Hand F={F} amt={0.5}><Cam k={1.9} cx={520} cy={880}>
        <Pocket F={F} wl={960}><You x={500} y={1400} s={1.5} mood="sad" look={[0, 8]} headTilt={10} blink={Math.min(blinkAt(F, 5), 0.45)} armL={150} elbowL={20} armR={150} elbowR={20} /></Pocket>
      </Cam></Hand>
    );
  } },
  // J · "Then… a hammering on the hull." Outside: a diver strikes the hull, rings of sound spread; inside the bubble flares
  { from: 709, to: 783, z0: 1.0, z1: 1.08, fx: 400, fy: 1050, render: (f) => {
    const F = f + 709;
    const hit = (a: number) => keys(F, [[a - 8, -40], [a, 40], [a + 6, -10]]);
    const arm = F < 745 ? hit(737) : F < 757 ? hit(750) : hit(762);
    return (
      <Hand F={F} amt={0.7}><Shake F={F} at={[737, 750, 762]} amp={14}><Cam k={1.35} cx={420} cy={1000}>
        <Deep F={F} day={0.6} rings={[737, 750, 762]} bubble={0.6 + 0.4 * ramp(F, 737, 745)}>
          <Diver x={150} y={1040} s={0.75} facing={1} rot={-20} mood="neutral" look={[14, 0]} blink={blinkAt(F, 6)} armR={90 + arm} elbowR={-30} armL={30}
            holdR={<g transform="rotate(90)"><rect x={-10} y={-80} width={20} height={80} fill="#6a5a3a" stroke={INK} strokeWidth={4} /><rect x={-34} y={-104} width={68} height={30} rx={4} fill="#8c8f95" stroke={INK} strokeWidth={5} /></g>} />
        </Deep>
      </Cam></Shake></Hand>
    );
  } },
  // K · "A light in the water. A diver, searching for bodies." Inside: a torch beam cuts the dark; the diver swims in, slowly
  { from: 783, to: 892, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 783;
    const dx = keys(F, [[783, 1300], [880, 740]]);
    const beam = ramp(F, 785, 795) * (0.85 + 0.15 * Math.sin(F * 0.3));
    return (
      <Hand F={F} amt={0.7}><Cam k={1.1} cx={560} cy={1000}>
        <Pocket F={F} wl={900} torch={<Diver x={dx} y={1400} s={0.95} facing={-1} rot={-62} beam={beam} mood="neutral" look={[12, 4]} blink={blinkAt(F, 7)} armR={120} armL={160} walk={F * 0.15} />}>
          <You x={300} y={1300} s={1.35} mood={F > 840 ? "surprised" : "sad"} look={[F > 840 ? 18 : 0, F > 840 ? 10 : 6]} headTilt={6} blink={blinkAt(F, 8)} armL={150} elbowL={20} armR={150} elbowR={20} />
        </Pocket>
      </Cam></Hand>
    );
  } },
  // L · "You reach out… and tap him." Your hand goes into the water and taps the diver's shoulder; he jolts
  { from: 892, to: 957, z0: 1.0, z1: 1.08, fx: 600, fy: 1000, render: (f) => {
    const F = f + 892;
    const reach = eout(ramp(F, 899, 928));
    const jolt = F > 932 ? Math.exp(-(F - 932) / 8) * 20 : 0;
    return (
      <Hand F={F} amt={0.8}><Shake F={F} at={[932]} amp={12}><Cam k={1.4} cx={600} cy={1000}>
        <Pocket F={F} wl={900} torch={<Diver x={620 + jolt} y={1340 - jolt} s={0.95} facing={-1} rot={-55 - jolt} beam={0.8} mood={F > 934 ? "surprised" : "neutral"} look={F > 934 ? [-14, -14] : [12, 4]} blink={1} armR={120} armL={160} />}>
          <You x={420} y={1300} s={1.35} mood={F > 930 ? "worried" : "surprised"} look={[16, 10]} headTilt={4} blink={blinkAt(F, 9)} armL={150} elbowL={20} armR={lerp(150, 95, reach)} elbowR={lerp(20, -20, reach)} />
        </Pocket>
      </Cam></Shake></Hand>
    );
  } },
  // M · "Harrison Okene had survived sixty hours under the sea." Up through the water: the diver brings you up towards the bright surface
  { from: 957, to: 1073, z0: 1.0, z1: 1.08, fx: 540, fy: 800, render: (f) => {
    const F = f + 957;
    const rise = eio(ramp(F, 960, 1070));
    return (
      <Hand F={F} amt={0.6}><Cam k={1.0} cx={540} cy={lerp(1050, 700, rise)}>
        <Deep F={F} day={lerp(0.6, 1, rise)} bubble={0}>
          <g transform={`translate(0 ${-rise * 700})`}>
            <Diver x={640} y={1500} s={0.8} facing={-1} rot={-8} mood="neutral" look={[0, -10]} blink={blinkAt(F, 10)} armR={150} armL={110} walk={F * 0.12} />
            <You x={430} y={1470} s={0.8} mood={F > 1000 ? "happy" : "sad"} look={[0, -16]} headTilt={-8} blink={blinkAt(F, 11)} armL={170} armR={110} elbowR={20} walk={F * 0.1} />
          </g>
        </Deep>
      </Cam></Hand>
    );
  } },
  // N · "Could you have held on?" Back in the dark air pocket: you look straight at us
  { from: 1073, to: FILM_FRAMES, z0: 1.0, z1: 1.08, fx: 520, fy: 880, render: (f) => {
    const F = f + 1073;
    return (
      <Hand F={F} amt={0.6}><Cam k={1.9} cx={520} cy={880}>
        <Pocket F={F} wl={960}><You x={500} y={1400} s={1.5} mood="worried" look={F > 1084 ? [0, 2] : [10, -12]} headTilt={-4} blink={blinkAt(F, 12)} armL={150} elbowL={20} armR={150} elbowR={20} /></Pocket>
      </Cam></Hand>
    );
  } },
];

const Defs: React.FC = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
      <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#020507" stopOpacity="0" /><stop offset="1" stopColor="#020507" stopOpacity="0.65" /></radialGradient>
      <linearGradient id="capShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#020507" stopOpacity="0" /><stop offset="0.4" stopColor="#020507" stopOpacity="0.45" /><stop offset="1" stopColor="#020507" stopOpacity="0.55" /></linearGradient>
    </defs>
  </svg>
);

export const PocketFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 16, FILM_FRAMES - 1), f >= 381 && f < 383 ? 1 : 0, f >= 955 && f < 957 ? 1 : 0);
  return (
    <AbsoluteFill style={{ backgroundColor: DEEP }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/air-pocket/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_room_tone" ambVol={0.5} sfx={SFX} />
      <Defs />
      <Shots f={f} shots={SHOTS} />
      <svg width={VW} height={VH} style={{ position: "absolute", inset: 0 }}>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <rect x={0} y={1280} width={VW} height={VH - 1280} fill="url(#capShade)" />
      </svg>
      <Captions f={f} words={WORDS} chunks={CHUNKS} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};

// 9:16 cover: you in the air pocket under the upside-down toilet
export const PocketThumb: React.FC = () => {
  const F = 470;
  return (
    <AbsoluteFill style={{ backgroundColor: DEEP }}>
      <Defs />
      <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", inset: 0 }}>
        <Cam k={1.25} cx={560} cy={820}>
          <Pocket F={F} wl={980}><You x={500} y={1420} s={1.5} mood="worried" look={[0, -14]} headTilt={-4} blink={1} armL={150} elbowL={20} armR={140} elbowR={30} sweat={1} /></Pocket>
        </Cam>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <text x={540} y={1400} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={124} fill="#fff" stroke={INK} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round">60 HOURS</text>
        <text x={540} y={1540} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={112} fill="#ffd84a" stroke={INK} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round">UNDERWATER</text>
      </svg>
    </AbsoluteFill>
  );
};
