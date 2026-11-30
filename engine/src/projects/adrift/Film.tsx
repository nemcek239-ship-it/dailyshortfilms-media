import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { blinkAt, Captions, CAPTION_FONT, clamp01, eio, eout, Figure, FigureProps, INK, keys, lerp, mix, pop, ramp, rnd, ShotDef, Shots, Sfx, Soundtrack, VH, VW } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "Lost at Sea… for 438 Days" (9:16). True survival story: in November 2012 a fisherman leaves the Mexican coast in a small
// open boat with a younger crewmate; a storm drives them out to sea, the engine dies, they drift west across the Pacific.
// They eat raw fish, birds and turtles caught by hand and drink rain; the crewmate dies after about four months.
// On 30 January 2014 the boat washes onto Ebon Atoll (Marshall Islands), ~10,800 km away, after 438 days.
// Named in the description only: José Salvador Alvarenga (our figure is the generic teal hero, no likeness).
// Sources: Jonathan Franklin, "438 Days" (2015); The Guardian, 7 Nov 2015.
// Acted out: the outboard's pull cord gives only smoke; the coast lights sink behind the swell; lightning + a breaking wave;
// an empty cooler and an empty jug; bare hands snatch a fish, a seabird, a turtle; a bucket and open mouth in the rain;
// the friend lying still under a tarp; tally marks scratched on the hull under changing moons; dawn + palm trees; a long
// wake to a tiny island; the hull covered in marks with "438" scratched last; you on the sand looking at us.
// Key frames: engine dead f25–55 · coast gone f76–107 · fisherman f135 · storm f171 · Pacific f251 · No food f290 ·
// No fresh water f321 · fish f377 · hands f405 · birds f442 · turtles f474 · rain f527 · friend f560 · make it f603 ·
// moons f639 · another f691 · Then f719 · morning f748 · palm trees f777 · tiny island f820 · eleven thousand f867 · home f921 ·
// drifting f955 · four hundred f973 · thirty-eight f1001 · days f1020 · Could you have held on f1048–1077.

export const FILM_FRAMES = VOICE_END + 62; // 1139

export const SFX: Sfx[] = [
  [24, "sfx_grab", 0.35], [30, "sfx_flicker", 0.25], [42, "sfx_thud", 0.3], [48, "sfx_poof", 0.25],
  [128, "sfx_splash", 0.2], [170, "sfx_reveal_hit", 0.35], [186, "sfx_whoosh", 0.3], [200, "sfx_splash", 0.35], [252, "sfx_thud", 0.3],
  [289, "sfx_latch", 0.3], [320, "sfx_slide", 0.2], [337, "sfx_gulp", 0.15],
  [378, "sfx_splash", 0.35], [385, "sfx_grab", 0.4], [440, "sfx_whoosh", 0.2], [452, "sfx_grab", 0.4], [474, "sfx_splash", 0.3],
  [512, "sfx_splash", 0.12], [604, "sfx_whoosh", 0.12],
  [640, "sfx_tick", 0.2], [662, "sfx_tick", 0.2], [684, "sfx_tick", 0.2], [706, "sfx_tick", 0.2],
  [776, "sfx_sparkle", 0.3], [790, "sfx_whoosh", 0.2], [880, "sfx_splash", 0.25], [920, "sfx_thud", 0.3],
  [1001, "sfx_reveal_hit", 0.3], [1046, "sfx_whoosh", 0.18], [1092, "sfx_ding", 0.2],
];

// palette: open ocean; ONE light per shot (moon, lightning, grey storm sky, sunrise, tropical sun). You = teal, friend = orange.
const TEAL = "#1fb3a3", ORANGE = "#ff8a2a", HULLC = "#e8e3d6", STRIPE = "#2f6f9a";
const SEA = "#12324a", NIGHT = "#081120";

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
const waveY = (x: number, F: number, y: number, amp: number) => y + Math.sin(x * 0.006 + F * 0.05) * amp + Math.sin(x * 0.02 - F * 0.1) * amp * 0.2;
const Waves: React.FC<{ F: number; y: number; amp?: number; color?: string; edge?: string; op?: number }> = ({ F, y, amp = 30, color = SEA, edge = "#8fc6e0", op = 1 }) => {
  const pts: string[] = [];
  for (let x = -800; x <= VW + 800; x += 30) pts.push(`${x},${waveY(x, F, y, amp)}`);
  return <path d={`M -800,${VH + 1200} L ${pts.join(" L ")} L ${VW + 800},${VH + 1200} Z`} fill={color} stroke={edge} strokeWidth={6} opacity={op} />;
};
const Rain: React.FC<{ F: number; n?: number; op?: number; slant?: number }> = ({ F, n = 60, op = 0.4, slant = 10 }) => (
  <g>{Array.from({ length: n }, (_, i) => { const x = (rnd("rx" + i) * (VW + 400) + F * slant * 0.6) % (VW + 400) - 200, y = (rnd("ry" + i) * (VH + 300) + F * 34) % (VH + 300) - 150;
    return <path key={i} d={`M ${x},${y} l ${-slant},34`} stroke="#b9cbe0" strokeWidth={3} opacity={op} />; })}</g>
);
// sky: a gradient + one light (moon, sun or nothing)
const Sky: React.FC<{ F: number; top: string; bot: string; horizon?: number; moon?: [number, number, number]; sun?: [number, number, number]; stars?: number }> = ({ F, top, bot, horizon = 1000, moon, sun, stars = 0 }) => (
  <g>
    <linearGradient id={`sky${top}${bot}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bot} /></linearGradient>
    <rect x={-1000} y={-1000} width={VW + 2000} height={horizon + 1200} fill={`url(#sky${top}${bot})`} />
    {stars > 0 && Array.from({ length: 50 }, (_, i) => <circle key={i} cx={rnd("sx" + i) * VW} cy={rnd("sy" + i) * horizon * 0.8} r={1.5 + rnd("sr" + i) * 2} fill="#fff" opacity={stars * (0.25 + 0.4 * Math.abs(Math.sin(F * 0.04 + i)))} />)}
    {moon && <g><circle cx={moon[0]} cy={moon[1]} r={170} fill="#e8eef7" opacity={0.08} /><circle cx={moon[0]} cy={moon[1]} r={70} fill="#e8eef7" />
      {moon[2] < 1 && <circle cx={moon[0] - 140 * moon[2]} cy={moon[1] - 6} r={70} fill={top} />}</g>}
    {sun && <g><circle cx={sun[0]} cy={sun[1]} r={sun[2] * 3} fill="#ffd27a" opacity={0.12} /><circle cx={sun[0]} cy={sun[1]} r={sun[2]} fill="#ffe2a0" /></g>}
  </g>
);

// ---------- props ----------
// the boat: a small open fibreglass skiff, bow to the right, outboard at the stern. Origin = waterline centre.
const Boat: React.FC<{ x: number; y: number; rot?: number; s?: number; marks?: number; motorSmoke?: number; F: number; children?: React.ReactNode; inside?: React.ReactNode }> = ({ x, y, rot = 0, s = 1, marks = 0, motorSmoke = 0, F, children, inside }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    {inside}
    {/* the outboard */}
    <g transform="translate(-372 -96)">
      <rect x={-58} y={-70} width={86} height={92} rx={18} fill="#3b3f46" stroke={INK} strokeWidth={7} />
      <rect x={-26} y={20} width={24} height={150} fill="#2b2e33" stroke={INK} strokeWidth={6} />
      {motorSmoke > 0 && [0, 1, 2].map((k) => <circle key={k} cx={-20 - k * 30 - motorSmoke * 40} cy={-90 - k * 40 - motorSmoke * 80} r={24 + k * 10 + motorSmoke * 20} fill="#9aa0a8" opacity={0.5 * (1 - motorSmoke)} />)}
    </g>
    {children}
    <path d="M -370,-110 L 400,-130 Q 360,20 260,60 L -350,60 Z" fill={HULLC} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    <path d="M -366,-70 L 382,-88" stroke={STRIPE} strokeWidth={14} />
    <path d="M -370,-110 L 400,-130" stroke={INK} strokeWidth={12} strokeLinecap="round" />
    {/* tally marks scratched into the hull */}
    {Array.from({ length: Math.floor(marks) }, (_, i) => {
      const g = Math.floor(i / 5), r = i % 5, row = Math.floor(g / 22), col = g % 22;
      const gx = -320 + col * 30 + (r === 4 ? 0 : r * 5), gy = -50 + row * 28;
      return r === 4 ? <path key={i} d={`M ${gx - 4},${gy + 18} l 24,-18`} stroke="#6b6658" strokeWidth={2.5} /> : <path key={i} d={`M ${gx},${gy} l 0,20`} stroke="#6b6658" strokeWidth={2.5} />;
    })}
  </g>
);
const Fish: React.FC<{ x: number; y: number; rot?: number; s?: number; flap?: number }> = ({ x, y, rot = 0, s = 1, flap = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d={`M 50,0 L 90,${-26 + flap * 10} L 86,${26 + flap * 10} Z`} fill="#9fb3c2" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <ellipse cx={0} cy={0} rx={62} ry={28} fill="#c7d5df" stroke={INK} strokeWidth={6} />
    <circle cx={-34} cy={-6} r={5} fill={INK} />
  </g>
);
const Bird: React.FC<{ x: number; y: number; s?: number; flap?: number }> = ({ x, y, s = 1, flap = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d={`M -10,-10 Q -60,${-60 - flap * 40} -110,${-30 - flap * 60}`} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
    <path d={`M 10,-10 Q 50,${-60 - flap * 40} 100,${-34 - flap * 60}`} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
    <ellipse cx={0} cy={0} rx={44} ry={24} fill="#f2f2ee" stroke={INK} strokeWidth={6} />
    <circle cx={40} cy={-18} r={18} fill="#f2f2ee" stroke={INK} strokeWidth={6} />
    <path d="M 56,-18 l 22,6 l -22,4 z" fill="#f2b23a" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    <circle cx={44} cy={-22} r={3.5} fill={INK} />
  </g>
);
const Turtle: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={-80} cy={-6} rx={30} ry={14} fill="#7aa36a" stroke={INK} strokeWidth={6} />
    <ellipse cx={0} cy={0} rx={90} ry={44} fill="#4f7a43" stroke={INK} strokeWidth={7} />
    <path d="M -50,-20 L 0,-36 L 50,-20 M -30,10 L 0,-36 L 30,10" stroke="#3a5c31" strokeWidth={4} fill="none" />
    <circle cx={-92} cy={-10} r={4} fill={INK} />
  </g>
);
const Palm: React.FC<{ x: number; y: number; s?: number; lean?: number; F: number }> = ({ x, y, s = 1, lean = 1, F }) => (
  <g transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
    <path d="M 0,0 Q 30,-160 70,-300" fill="none" stroke="#5a3e26" strokeWidth={22} strokeLinecap="round" />
    <path d="M 0,0 Q 30,-160 70,-300" fill="none" stroke={INK} strokeWidth={4} strokeDasharray="4 22" />
    {[-150, -100, -40, 20, 70, 130].map((a, k) => {
      const r = ((a + Math.sin(F * 0.06 + k) * 4) * Math.PI) / 180;
      return <path key={k} d={`M 70,-300 Q ${70 + Math.sin(r) * 80},${-300 - Math.cos(r) * 80 - 30} ${70 + Math.sin(r) * 160},${-300 - Math.cos(r) * 110 + 40}`} fill="none" stroke="#2f6e3a" strokeWidth={20} strokeLinecap="round" />;
    })}
  </g>
);
const Island: React.FC<{ F: number; x: number; y: number; s?: number }> = ({ F, x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={0} cy={0} rx={260} ry={50} fill="#e9d6a3" stroke={INK} strokeWidth={7} />
    <Palm F={F} x={-60} y={-10} s={0.9} />
    <Palm F={F} x={40} y={-6} s={0.75} lean={-1} />
    <Palm F={F} x={130} y={0} s={0.6} />
  </g>
);
// a short beard that grows with the days (drawn in figure space, matched to Figure's head)
const Beard: React.FC<{ x: number; y: number; s: number; amt: number; facing?: 1 | -1; tilt?: number }> = ({ x, y, s, amt, facing = 1, tilt = 0 }) => amt <= 0.01 ? null : (
  <g transform={`translate(${x} ${y}) scale(${s * facing} ${s}) rotate(${tilt} 0 ${-302})`}>
    <path d={`M -54,-334 Q -50,${-290 + amt * 22} 0,${-282 + amt * 30} Q 50,${-290 + amt * 22} 54,-334 Q 40,-300 0,-302 Q -40,-300 -54,-334 Z`} fill="#4a4038" stroke={INK} strokeWidth={5} strokeLinejoin="round" opacity={0.25 + 0.75 * amt} />
  </g>
);

// ---------- cast ----------
type P = Partial<FigureProps> & { x: number; y: number };
const You: React.FC<P & { beard?: number }> = ({ beard = 0, ...p }) => (
  <g><Figure coat={TEAL} hair="tuft" {...p} /><Beard x={p.x} y={p.y} s={p.s ?? 1} amt={beard} facing={p.facing} tilt={p.headTilt ?? 0} /></g>
);
const Friend: React.FC<P> = (p) => <Figure coat={ORANGE} hair="none" {...p} />;
const Cap: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y - 352 * s}) scale(${s})`}><path d="M -62,-26 Q -60,-80 0,-80 Q 60,-80 62,-26 Z" fill="#d9c27a" stroke={INK} strokeWidth={7} strokeLinejoin="round" /><path d="M 40,-30 L 110,-26" stroke={INK} strokeWidth={9} strokeLinecap="round" /></g>
);

// ---------- shots ----------
const SHOTS: ShotDef[] = [
  // A · "Your engine is dead…" Night, close on the stern: you yank the outboard's cord; a cough of smoke, nothing
  { from: 0, to: 66, z0: 1.0, z1: 1.08, fx: 420, fy: 980, render: (f) => {
    const F = f;
    const yank = keys(F, [[10, 40], [22, 40], [28, 150], [34, 140], [40, 60], [46, 150], [56, 120]]);
    return (
      <Hand F={F}><Shake F={F} at={[42]} amp={8}><Cam k={1.55} cx={330} cy={1000}>
        <Sky F={F} top="#050a16" bot="#13243a" horizon={1100} moon={[180, 420, 1]} stars={1} />
        <Waves F={F} y={1140} amp={26} />
        <Boat F={F} x={620} y={1180 + Math.sin(F * 0.07) * 8} rot={Math.sin(F * 0.05) * 2} motorSmoke={F > 41 ? ramp(F, 41, 62) : 0}
          inside={<You x={-160} y={60} s={1.15} facing={-1} mood={F > 44 ? "worried" : "neutral"} look={[-10, 6]} blink={blinkAt(F, 1)} armR={yank} elbowR={-20} armL={50} elbowL={30} headTilt={F > 44 ? 6 : 0} />} />
        <path d={`M ${620 - 372 - 30},${1180 - 120} L ${560 - 160 + Math.sin((yank * Math.PI) / 180) * -80},${1180 - 40 - 330}`} stroke="#d9d2bf" strokeWidth={3} opacity={0} />
      </Cam></Shake></Hand>
    );
  } },
  // A2 · "…and the coast is gone." Wide: the tiny boat on the swell, the coast lights on the horizon sink and go out
  { from: 66, to: 127, z0: 1.0, z1: 1.06, fx: 540, fy: 1000, render: (f) => {
    const F = f + 66;
    const coast = 1 - eio(ramp(F, 76, 107));
    return (
      <Hand F={F} amt={0.7}><Cam k={1.0} cx={540} cy={960}>
        <Sky F={F} top="#050a16" bot="#13243a" horizon={980} moon={[820, 330, 1]} stars={1} />
        <path d="M 820,400 L 600,1000 L 1040,1000 Z" fill="#e8eef7" opacity={0.05} />
        <g opacity={coast} transform={`translate(0 ${(1 - coast) * 40})`}>
          <path d="M -200,985 Q 200,950 600,980 L 600,1010 L -200,1010 Z" fill="#1a2535" />
          {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={-40 + i * 44} cy={978 + Math.sin(i) * 6} r={4} fill="#ffcf7a" opacity={0.6 + 0.4 * Math.sin(F * 0.2 + i)} />)}
        </g>
        <Waves F={F} y={1000} amp={22} />
        <Boat F={F} x={600} y={waveY(600, F, 1060, 50) + 10} rot={Math.sin(F * 0.05) * 4} s={0.42}
          inside={<g><You x={-140} y={40} s={1.15} facing={-1} mood="worried" look={[-14, -4]} blink={blinkAt(F, 2)} armL={10} armR={20} /><Friend x={160} y={40} s={1.1} facing={-1} mood="worried" look={[-14, -4]} blink={blinkAt(F, 3)} /></g>} />
        <Waves F={F + 40} y={1140} amp={40} op={0.9} />
      </Cam></Hand>
    );
  } },
  // B · "You're a fisherman." Grey morning, medium: you hold a long line; your friend (orange) at the bow; an empty net
  { from: 127, to: 170, z0: 1.0, z1: 1.06, fx: 540, fy: 900, render: (f) => {
    const F = f + 127;
    return (
      <Hand F={F}><Cam k={1.15} cx={540} cy={980}>
        <Sky F={F} top="#5a6878" bot="#a3aeb8" horizon={1060} />
        <Waves F={F} y={1100} amp={20} color="#2a4a5e" edge="#b8d4e2" />
        <Boat F={F} x={560} y={1220 + Math.sin(F * 0.07) * 8} rot={Math.sin(F * 0.05) * 1.5} s={1.1}
          inside={<g>
            <You x={-170} y={60} s={1.15} mood="neutral" look={[14, 2]} blink={blinkAt(F, 4)} armR={keys(F, [[127, 70], [150, 90]])} elbowR={-30} armL={40}
              holdR={<path d="M 0,0 L 120,-160" stroke="#8a6a44" strokeWidth={9} strokeLinecap="round" />} />
            <Cap x={-170} y={60} s={1.15} />
            <Friend x={190} y={60} s={1.05} facing={-1} mood="happy" look={[-12, 2]} blink={blinkAt(F, 5)} armL={30} armR={40} />
          </g>} />
        <path d={`M ${560 - 170 * 1.1 + 150},${1220 - 520} Q ${740},${1100} 820,${1110 + Math.sin(F * 0.1) * 6}`} fill="none" stroke="#e8e3d6" strokeWidth={3} />
      </Cam></Hand>
    );
  } },
  // C · "A storm has dragged your small boat far into the Pacific." Lightning, a towering wave, the boat tossed far out
  { from: 170, to: 284, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 170;
    const flash = (F > 170 && F < 176) || (F > 248 && F < 253) ? 1 : 0;
    const shrink = eio(ramp(F, 228, 270));
    const bx = lerp(560, 640, shrink), s = lerp(0.62, 0.22, shrink);
    return (
      <Hand F={F} amt={1.6}><Shake F={F} at={[171, 200, 252]} amp={18}><Cam k={1.0} cx={540} cy={960} rot={Math.sin(F * 0.06) * 2}>
        <Sky F={F} top={flash ? "#c9d6ff" : "#0b1220"} bot={flash ? "#6d7fa8" : "#1b2638"} horizon={1100} />
        {flash ? <path d="M 760,-50 L 690,300 L 760,320 L 660,720" fill="none" stroke="#fff" strokeWidth={10} strokeLinejoin="bevel" /> : null}
        <Waves F={F * 1.6} y={1040} amp={70} color="#0f2a3e" edge="#9fc8de" />
        <Boat F={F} x={bx} y={waveY(bx, F * 1.6, 1040, 70) + 14 * s} rot={Math.sin(F * 0.12) * 14} s={s}
          inside={<g><You x={-140} y={40} s={1.15} facing={1} mood="surprised" look={[0, -14]} blink={1} armL={160} armR={150} /><Friend x={160} y={40} s={1.1} facing={-1} mood="surprised" look={[0, -14]} blink={1} armL={150} armR={160} /></g>} />
        {/* the breaking wave in front */}
        <path d={`M -200,${VH + 400} L -200,${1260 - keys(F, [[180, 0], [205, 220], [230, 40]])} Q 300,${1100 - keys(F, [[180, 0], [205, 280], [230, 60]])} 700,${1300 - keys(F, [[180, 0], [205, 120], [230, 0]])} L 1400,1300 L 1400,${VH + 400} Z`} fill="#0b2335" stroke="#cfe6f2" strokeWidth={8} />
        <Rain F={F} n={90} op={0.5} slant={24} />
        {flash ? <rect x={-500} y={-500} width={VW + 1000} height={VH + 1000} fill="#dfe8ff" opacity={0.25} /> : null}
      </Cam></Shake></Hand>
    );
  } },
  // D · "No food. No fresh water." Calm grey sea, close: you open the cooler: empty; you shake the jug: not a drop
  { from: 284, to: 356, z0: 1.0, z1: 1.08, fx: 540, fy: 900, render: (f) => {
    const F = f + 284;
    const lid = eout(ramp(F, 286, 296));
    const jug = F > 316;
    const shakeJ = jug ? Math.sin(F * 1.2) * 14 * (1 - ramp(F, 335, 350)) : 0;
    return (
      <Hand F={F} amt={0.6}><Cam k={1.7} cx={520} cy={900}>
        <Sky F={F} top="#6c7a86" bot="#b7c0c6" horizon={1060} sun={[860, 380, 60]} />
        <Waves F={F} y={1100} amp={12} color="#2f5064" edge="#c2d8e4" />
        <Boat F={F} x={600} y={1240} rot={0} s={1.2} inside={<g>
          <You x={-80} y={60} s={1.15} mood={F > 296 ? "sad" : "neutral"} look={[F > 316 ? 18 : 10, F > 316 ? -8 : 12]} blink={blinkAt(F, 6)} beard={0.1} headTilt={jug ? -6 : 8}
            armR={jug ? 130 + shakeJ * 0.3 : 70} elbowR={jug ? -40 : 0} armL={jug ? 20 : 60}
            holdR={jug ? <g transform={`rotate(${170 + shakeJ})`}><rect x={-26} y={-30} width={52} height={80} rx={10} fill="#d8e6ee" stroke={INK} strokeWidth={5} opacity={0.95} /><rect x={-10} y={-48} width={20} height={20} fill="#3a6ea0" stroke={INK} strokeWidth={4} /></g> : undefined} />
          {/* the cooler */}
          <g transform="translate(140 -150)">
            <rect x={-80} y={-60} width={160} height={90} rx={10} fill="#e9eef2" stroke={INK} strokeWidth={6} />
            <rect x={-70} y={-50} width={140} height={20} fill="#b9c4cc" opacity={0.6} />
            <g transform={`rotate(${-lid * 110} -84 -60)`}><rect x={-86} y={-76} width={172} height={20} rx={8} fill="#3a6ea0" stroke={INK} strokeWidth={6} /></g>
          </g>
        </g>} />
      </Cam></Hand>
    );
  } },
  // E · "So you catch fish with your bare hands…" Over the side: your hands plunge in and come up with a flapping fish
  { from: 356, to: 434, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 356;
    const dip = keys(F, [[356, 80], [372, 150], [384, 150], [396, 100]]);
    const up = eout(ramp(F, 384, 400));
    return (
      <Hand F={F} amt={0.8}><Shake F={F} at={[385]} amp={10}><Cam k={1.35} cx={540} cy={1000}>
        <Sky F={F} top="#3f7fa8" bot="#a8d2e4" horizon={980} sun={[220, 260, 70]} />
        <Waves F={F} y={1020} amp={14} color="#1f5a78" edge="#d0ecf6" />
        {F < 384 && <Fish x={keys(F, [[356, 1000], [384, 720]])} y={1160} rot={0} s={1} flap={Math.sin(F * 0.6)} />}
        <Boat F={F} x={420} y={1170} rot={-3} s={1.05} inside={<You x={60} y={60} s={1.15} facing={1} mood={F > 386 ? "surprised" : "worried"} look={[16, 12]} blink={blinkAt(F, 7)} beard={0.2} headTilt={keys(F, [[356, 4], [380, 18], [400, 0]])} armR={dip} elbowR={-10} armL={dip - 10} elbowL={-10}
          holdR={F >= 384 ? <Fish x={20} y={-10 - up * 10} rot={-60 + Math.sin(F * 0.9) * 20} s={0.8} flap={Math.sin(F * 0.9)} /> : undefined} />} />
        {F > 377 && F < 400 && [0, 1, 2, 3].map((k) => <circle key={k} cx={700 + (k - 1.5) * 50} cy={1070 - ramp(F, 377, 400) * 120 + (k % 2) * 30} r={10} fill="#d0ecf6" opacity={1 - ramp(F, 377, 400)} />)}
      </Cam></Shake></Hand>
    );
  } },
  // E2 · "…then birds… then turtles." A seabird lands on the bow, you snatch it; a turtle surfaces beside the boat
  { from: 434, to: 506, z0: 1.0, z1: 1.07, fx: 540, fy: 1000, render: (f) => {
    const F = f + 434;
    const land = eout(ramp(F, 434, 446));
    const grab = F > 452;
    const turtle = eout(ramp(F, 470, 486));
    return (
      <Hand F={F} amt={0.8}><Shake F={F} at={[452]} amp={10}><Cam k={1.15} cx={540} cy={1000}>
        <Sky F={F} top="#3f7fa8" bot="#a8d2e4" horizon={980} sun={[880, 240, 70]} />
        <Waves F={F} y={1020} amp={14} color="#1f5a78" edge="#d0ecf6" />
        <Turtle x={keys(F, [[470, 980], [506, 900]])} y={lerp(1180, 1080, turtle)} s={1.1} />
        <Boat F={F} x={440} y={1210} rot={-2} s={1.0} inside={<You x={40} y={60} s={1.15} facing={1} mood={grab ? "sly" : "worried"} look={F > 470 ? [18, 14] : [16, -12]} blink={blinkAt(F, 8)} beard={0.3}
          armR={grab ? keys(F, [[452, 120], [462, 70]]) : keys(F, [[434, 30], [450, 120]])} elbowR={-20} armL={40}
          holdR={grab ? <Bird x={20} y={0} s={0.55} flap={Math.sin(F * 1.1)} /> : undefined} />} />
        {!grab && <Bird x={lerp(1000, 800, land)} y={lerp(700, 975, land)} s={0.8} flap={F < 446 ? Math.sin(F * 0.9) : 0} />}
      </Cam></Shake></Hand>
    );
  } },
  // F · "You drink the rain." Grey downpour: head back, mouth to the sky, a bucket filling at your feet
  { from: 506, to: 555, z0: 1.0, z1: 1.08, fx: 540, fy: 900, render: (f) => {
    const F = f + 506;
    return (
      <Hand F={F} amt={0.6}><Cam k={1.5} cx={540} cy={900}>
        <Sky F={F} top="#3b4652" bot="#79868f" horizon={1060} />
        <Waves F={F} y={1100} amp={16} color="#273f50" edge="#a9c0cc" />
        <Boat F={F} x={560} y={1250} s={1.2} inside={<g>
          <You x={-40} y={60} s={1.15} mood="happy" look={[0, -20]} blink={0.15} beard={0.4} headTilt={-22} armL={keys(F, [[506, 30], [520, 150]])} elbowL={-30} armR={keys(F, [[506, 40], [522, 140]])} elbowR={-30} />
          <g transform="translate(170 -150)"><path d="M -50,-60 L 50,-60 L 40,30 L -40,30 Z" fill="#c9c2b0" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
            <rect x={-44} y={lerp(-10, -50, ramp(F, 506, 555))} width={88} height={6} fill="#9fd0ea" /></g>
        </g>} />
        <Rain F={F} n={110} op={0.55} slant={6} />
      </Cam></Hand>
    );
  } },
  // G · "Your friend on board doesn't make it." Dusk: your friend lies still under a tarp; you sit beside him, head down
  { from: 555, to: 623, z0: 1.0, z1: 1.08, fx: 540, fy: 950, render: (f) => {
    const F = f + 555;
    const tarp = eout(ramp(F, 596, 616));
    return (
      <Hand F={F} amt={0.5}><Cam k={1.3} cx={540} cy={960}>
        <Sky F={F} top="#2a2238" bot="#7a5a62" horizon={1060} sun={[860, 1040, 70]} />
        <Waves F={F} y={1080} amp={10} color="#1f2a3a" edge="#a08a92" />
        <Boat F={F} x={540} y={1240} s={1.15} inside={<g>
          <g transform="translate(-70 -150) rotate(90)"><Friend x={0} y={0} s={0.7} mood="sad" look={[0, 0]} blink={0.1} armL={10} armR={20} /></g>
          <path d={`M -40,-200 L ${lerp(-20, 160, tarp)},${-210 + (1 - tarp) * 20} L ${lerp(-20, 160, tarp)},-112 L -40,-112 Z`} fill="#4f6a8a" stroke={INK} strokeWidth={6} opacity={tarp} />
          <You x={-260} y={60} s={1.15} mood="sad" look={[16, 18]} blink={blinkAt(F, 9)} beard={0.5} headTilt={16} armR={keys(F, [[555, 60], [575, 80], [596, 50]])} elbowR={0} armL={20} />
        </g>} />
      </Cam></Hand>
    );
  } },
  // H · "You count the moons… one after another." Night after night: a moon cycles above; you scratch another mark on the hull
  { from: 623, to: 719, z0: 1.0, z1: 1.06, fx: 540, fy: 950, render: (f) => {
    const F = f + 623;
    const cyc = (F - 623) / 22; // one moon every ~22 frames
    const ph = cyc % 1;
    const marks = 60 + Math.floor(cyc) * 30 + Math.floor(ph * 30);
    const scratch = Math.sin(F * 0.9) * 8;
    return (
      <Hand F={F} amt={0.5}><Cam k={1.15} cx={540} cy={960}>
        <Sky F={F} top="#050a16" bot="#142236" horizon={1060} moon={[lerp(200, 880, ph), 520 - Math.sin(ph * Math.PI) * 260, Math.abs(ph * 2 - 1)]} stars={1} />
        <Waves F={F} y={1080} amp={14} />
        <Boat F={F} x={560} y={1230} s={1.15} marks={marks} inside={<You x={-120} y={60} s={1.15} mood="sad" look={[10, 18]} blink={blinkAt(F, 10)} beard={lerp(0.55, 0.85, ramp(F, 623, 719))} headTilt={12}
          armR={70 + scratch} elbowR={30} armL={20}
          holdR={<path d="M 0,0 L 0,30" stroke="#8a8f96" strokeWidth={5} strokeLinecap="round" />} />} />
      </Cam></Hand>
    );
  } },
  // I · "Then, one morning… palm trees." Sunrise behind you; you lift your head; palm trees rise over the horizon; you stand
  { from: 719, to: 816, z0: 1.0, z1: 1.08, fx: 540, fy: 950, render: (f) => {
    const F = f + 719;
    const sunUp = eout(ramp(F, 719, 770));
    const palms = eout(ramp(F, 776, 792));
    const stand = eout(ramp(F, 788, 802));
    return (
      <Hand F={F} amt={0.6}><Cam k={1.2} cx={540} cy={960}>
        <Sky F={F} top={mix("#14203a", "#f2a25c", sunUp * 0.7)} bot={mix("#2a3550", "#ffd9a0", sunUp)} horizon={1060} sun={[180, lerp(1100, 860, sunUp), 80]} />
        <g transform={`translate(0 ${(1 - palms) * 90})`}><Island F={F} x={850} y={1062} s={0.45} /></g>
        <Waves F={F} y={1070} amp={12} color={mix(SEA, "#2f5a74", sunUp)} edge="#ffd9a0" />
        <Boat F={F} x={480} y={1240} s={1.15} marks={200} inside={<You x={-60} y={60 - stand * 40} s={1.15} mood={F > 778 ? "surprised" : "sad"} look={F > 760 ? [18, -10] : [6, 16]} blink={blinkAt(F, 11)} beard={0.9} headTilt={F > 760 ? -4 : 14}
          armR={F > 792 ? keys(F, [[792, 30], [806, 120]]) : 30} elbowR={-20} armL={20} />} />
      </Cam></Hand>
    );
  } },
  // J · "A tiny island, almost eleven thousand kilometres from home." High wide: the boat, a wake trailing back to the edge of the world
  { from: 816, to: 880, z0: 1.0, z1: 1.06, fx: 540, fy: 900, render: (f) => {
    const F = f + 816;
    const bx = keys(F, [[816, 600], [880, 520]]);
    const trail = eout(ramp(F, 854, 880));
    return (
      <Hand F={F} amt={0.4}><Cam k={1.0} cx={540} cy={960}>
        <rect x={-500} y={-500} width={VW + 1000} height={VH + 1000} fill="#1f6a8c" />
        {Array.from({ length: 40 }, (_, i) => <path key={i} d={`M ${rnd("wx" + i) * VW},${rnd("wy" + i) * VH} q 20,-10 40,0`} stroke="#8fd0e6" strokeWidth={3} fill="none" opacity={0.35 + 0.2 * Math.sin(F * 0.1 + i)} transform={`translate(${Math.sin(F * 0.03 + i) * 10} 0)`} />)}
        {/* the wake: a long dotted line from the boat back to the far top corner, curving across the ocean */}
        <path d={`M ${bx + 20},${1060} C 900,800 1200,300 1300,-300`} fill="none" stroke="#e8f6fb" strokeWidth={14} strokeDasharray="6 26" strokeLinecap="round" opacity={0.7} />
        <path d={`M ${bx + 20},${1060} C 900,800 1200,300 1300,-300`} fill="none" stroke="#1f6a8c" strokeWidth={12} pathLength={100} strokeDasharray={`${100 - 60 * trail} 100`} strokeDashoffset={-60 * trail} opacity={0} />
        {/* the island seen from above */}
        <g transform="translate(330 1180)">
          <ellipse cx={0} cy={0} rx={240} ry={150} fill="#3aa7b8" opacity={0.6} />
          <ellipse cx={0} cy={0} rx={190} ry={110} fill="#e9d6a3" stroke={INK} strokeWidth={7} />
          {[[-60, -20], [20, 10], [80, -30], [-10, -60]].map(([x, y], k) => <g key={k} transform={`translate(${x} ${y}) rotate(${F * 0.3 + k * 40})`}>{[0, 1, 2, 3, 4].map((j) => <ellipse key={j} cx={0} cy={-28} rx={10} ry={30} fill="#2f6e3a" stroke={INK} strokeWidth={3} transform={`rotate(${j * 72})`} />)}</g>)}
        </g>
        {/* the boat from above */}
        <g transform={`translate(${bx} 1060) rotate(-140) scale(0.32)`}>
          <path d="M -370,-90 Q 0,-130 400,0 Q 0,130 -370,90 Z" fill={HULLC} stroke={INK} strokeWidth={14} />
          <circle cx={-80} cy={0} r={60} fill={TEAL} stroke={INK} strokeWidth={12} />
        </g>
      </Cam></Hand>
    );
  } },
  // J2 · "…from home." On the beach: you stagger off the boat onto the sand and drop to your knees
  { from: 880, to: 944, z0: 1.0, z1: 1.07, fx: 540, fy: 950, render: (f) => {
    const F = f + 880;
    const walkX = keys(F, [[880, 260], [918, 520]]);
    const drop = eout(ramp(F, 916, 926));
    return (
      <Hand F={F} amt={0.6}><Shake F={F} at={[920]} amp={8}><Cam k={1.15} cx={540} cy={980}>
        <Sky F={F} top="#3f8fc0" bot="#bfe6f2" horizon={980} sun={[880, 260, 70]} />
        <Waves F={F} y={990} amp={8} color="#2a90b0" edge="#e6f8ff" />
        <path d={`M -300,1100 Q 500,1040 1400,1080 L 1400,${VH + 400} L -300,${VH + 400} Z`} fill="#e9d6a3" stroke={INK} strokeWidth={7} />
        <Palm F={F} x={860} y={1100} s={1.2} lean={-1} />
        <Palm F={F} x={980} y={1110} s={0.9} lean={-1} />
        <Boat F={F} x={-40} y={1130} rot={-6} s={0.8} marks={300} />
        <You x={walkX} y={1250 + drop * 110} s={1.25} mood="sad" look={[10, 10]} blink={blinkAt(F, 12)} beard={0.95} headTilt={8 + drop * 10} walk={F < 916 ? F * 0.25 : undefined} armL={drop * 40} armR={drop * 50} />
      </Cam></Shake></Hand>
    );
  } },
  // K · "You've been drifting for four hundred and thirty-eight days." Close along the hull: marks everywhere; the last scratch: 438
  { from: 944, to: 1046, z0: 1.0, z1: 1.1, fx: 540, fy: 1000, render: (f) => {
    const F = f + 944;
    const pan = eio(ramp(F, 944, 1000));
    const num = pop(F, 1000, 10);
    return (
      <Hand F={F} amt={0.4}><Cam k={2.4} cx={lerp(380, 760, pan)} cy={1100}>
        <Sky F={F} top="#3f8fc0" bot="#bfe6f2" horizon={980} sun={[880, 260, 70]} />
        <path d={`M -300,1100 Q 500,1040 1400,1080 L 1400,${VH + 400} L -300,${VH + 400} Z`} fill="#e9d6a3" />
        <Boat F={F} x={600} y={1160} s={1.0} marks={438} />
        {num > 0.01 && <g transform={`translate(860 1070) scale(${num})`}>
          <text x={0} y={0} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={50} fill="#f4efe2" stroke="#3a372f" strokeWidth={4}>438</text>
        </g>}
      </Cam></Hand>
    );
  } },
  // L · "Could you have held on?" On the sand, thin and bearded, you look straight at us
  { from: 1046, to: FILM_FRAMES, z0: 1.0, z1: 1.08, fx: 540, fy: 820, render: (f) => {
    const F = f + 1046;
    return (
      <Hand F={F} amt={0.5}><Cam k={1.6} cx={540} cy={900}>
        <Sky F={F} top="#3f8fc0" bot="#bfe6f2" horizon={980} sun={[880, 240, 70]} />
        <Waves F={F} y={990} amp={8} color="#2a90b0" edge="#e6f8ff" />
        <path d={`M -300,1100 Q 500,1040 1400,1080 L 1400,${VH + 400} L -300,${VH + 400} Z`} fill="#e9d6a3" stroke={INK} strokeWidth={7} />
        <Palm F={F} x={860} y={1100} s={1.2} lean={-1} />
        <You x={520} y={1330} s={1.25} mood="worried" look={F > 1056 ? [0, 2] : [14, -6]} blink={blinkAt(F, 13)} beard={1} headTilt={-4} armL={20} armR={30} />
      </Cam></Hand>
    );
  } },
];

const Defs: React.FC = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
      <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#020507" stopOpacity="0" /><stop offset="1" stopColor="#020507" stopOpacity="0.6" /></radialGradient>
      <linearGradient id="capShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#020507" stopOpacity="0" /><stop offset="0.4" stopColor="#020507" stopOpacity="0.4" /><stop offset="1" stopColor="#020507" stopOpacity="0.5" /></linearGradient>
    </defs>
  </svg>
);

export const AdriftFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 16, FILM_FRAMES - 1), f >= 774 && f < 776 ? 1 : 0);
  return (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/adrift/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_water" ambVol={0.55} sfx={SFX} />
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

// 9:16 cover: you, bearded, alone in the boat under the moon, the hull full of marks
export const AdriftThumb: React.FC = () => {
  const F = 690;
  return (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <Defs />
      <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", inset: 0 }}>
        <Cam k={1.15} cx={540} cy={1010}>
          <Sky F={F} top="#050a16" bot="#142236" horizon={1060} moon={[800, 420, 1]} stars={1} />
          <path d="M 800,490 L 580,1060 L 1020,1060 Z" fill="#e8eef7" opacity={0.06} />
          <Waves F={F} y={1080} amp={14} />
          <Boat F={F} x={560} y={1230} s={1.15} marks={300} inside={<You x={-100} y={60} s={1.15} mood="worried" look={[0, -6]} blink={1} beard={0.9} headTilt={-4} armL={20} armR={30} />} />
        </Cam>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <text x={540} y={1440} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={124} fill="#fff" stroke={INK} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round">LOST AT SEA</text>
        <text x={540} y={1580} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={112} fill="#ffd84a" stroke={INK} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round">438 DAYS</text>
      </svg>
    </AbsoluteFill>
  );
};
