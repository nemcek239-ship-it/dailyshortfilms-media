import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { blinkAt, Captions, CAPTION_FONT, clamp01, eio, eout, Figure, FigureProps, Glint, INK, keys, lerp, mix, pop, ramp, rnd, ShotDef, Shots, Sfx, Soundtrack, VH, VW } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "Five Seconds" (9:16, 1080x1920). A dealer in a crimson coat offers you a choice in a rainy alley under one bulb:
// him ($10,000 every day for life, but never a billionaire) or the man with the briefcase ($100 million now, spend it all in 24 hours).
// Every offer is acted out: a desk calendar drops a bundle per day, a gold "$1B" door slams and locks, the briefcase erupts,
// a wall timer races from 24:00:00 to zero and the pile goes up in smoke. Ends on the viewer's choice card (requested by the creator).
// Voice: ElevenLabs eleven_v4 "Liam – Viral Short-Form Storyteller" (s60/sim75), one take cut into lines and re-ordered into the dialogue;
// Person 2 lifted +2 semitones (formants kept). Muxed at +15 frames.
// Key frames: choose f61 · Me f89 · him f126 · Wait f149 · Choose me f209 · ten thousand f264 · every single day f292 · rest of your life f340 ·
// insane f397 · catch f443 · Nothing f466 · billionaire f537 · what does he offer f598 · Choose him f638 · one hundred million f701 ·
// Right now f756 · easy choice f798 · one problem f837 · What problem f874 · spend f934 · twenty-four hours f991 · lose everything f1034 ·
// So… f1086 · choosing f1127 · I… f1148 · No f1165 · YOU f1186 · watching this f1209 · Ten thousand a day f1254 · hundred million f1301 · voice ends f1349.

export const FILM_FRAMES = VOICE_END + 121; // 1470
const CARD_AT = 1248;

export const SFX: Sfx[] = [
  [8, "sfx_tick", 0.3], [38, "sfx_tick", 0.3], [68, "sfx_tick", 0.3],
  [118, "sfx_grab", 0.3], [143, "sfx_whoosh", 0.2],
  [203, "sfx_whoosh", 0.2], [262, "sfx_coin", 0.35], [292, "sfx_coin", 0.3], [318, "sfx_coin", 0.3], [338, "sfx_riffle", 0.4],
  [378, "sfx_whoosh", 0.2], [458, "sfx_whoosh", 0.2], [532, "sfx_slam", 0.5], [546, "sfx_lock", 0.45],
  [560, "sfx_whoosh", 0.2], [633, "sfx_whoosh", 0.2], [698, "sfx_latch", 0.45], [703, "sfx_money", 0.45], [756, "sfx_thud", 0.45],
  [778, "sfx_whoosh", 0.2], [830, "sfx_reveal_hit", 0.4], [868, "sfx_whoosh", 0.2],
  [903, "sfx_whoosh", 0.2], [910, "sfx_timer", 0.3], [1036, "sfx_alarm", 0.35], [1046, "sfx_poof", 0.5],
  [1073, "sfx_whoosh", 0.2], [1143, "sfx_gulp", 0.35], [1160, "sfx_whoosh", 0.22], [1184, "sfx_thud", 0.35],
  [CARD_AT, "sfx_whoosh", 0.3], [1252, "sfx_pop", 0.35], [1299, "sfx_pop", 0.35], [1352, "sfx_ding", 0.4],
];

// palette: a wet plum-grey alley at night, ONE bare bulb. Costume colours: you teal, the dealer crimson, the man with the money mustard.
const NIGHT = "#0f121c", BRICK = "#2a2632", BRICK_LINE = "#211d28", GROUND_C = "#12141e", PUDDLE = "#1c2030";
const BULB = "#ffe0a3", TEAL = "#1fb3a3", CRIMSON = "#c23b4b", MUSTARD = "#d29b22";
const BILL = "#7da877", BILL_D = "#5c8558", BAND = "#efe6c8", GOLD = "#c9a23a", WOOD = "#5a3f2c";
const GROUND = 1480, BULB_X = 540, BULB_Y = 300;

// ---------- camera: frame the 1080x1920 world around (cx, cy) at zoom k ----------
const Cam: React.FC<{ k?: number; cx?: number; cy?: number; children: React.ReactNode }> = ({ k = 1, cx = VW / 2, cy = VH / 2, children }) => (
  <g transform={`translate(${VW / 2 - cx * k} ${VH / 2 - cy * k}) scale(${k})`}>{children}</g>
);
// handheld (frames-only style): summed slow sines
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

// ---------- set: the alley ----------
const Rain: React.FC<{ F: number; n?: number }> = ({ F, n = 70 }) => (
  <g>{Array.from({ length: n }, (_, i) => {
    const x0 = rnd("rx" + i) * (VW + 200) - 100, sp = 24 + rnd("rs" + i) * 14, ph = rnd("rp" + i) * VH;
    const y = ((ph + F * sp) % (VH + 200)) - 100, x = x0 - (y / VH) * 50;
    const inCone = Math.abs(x - BULB_X) < 120 + (y - BULB_Y) * 0.32 && y > BULB_Y && y < GROUND;
    return <path key={i} d={`M ${x},${y} l -4,28`} stroke={inCone ? "#fff1cf" : "#8e9cc0"} strokeWidth={inCone ? 3 : 2.2} opacity={inCone ? 0.55 : 0.2} strokeLinecap="round" />;
  })}</g>
);
const Alley: React.FC<{ F: number; dim?: number; blur?: boolean; wall?: React.ReactNode }> = ({ F, dim = 1, blur, wall }) => {
  const sway = Math.sin(F * 0.05) * 5;
  return (
    <g>
      <g filter={blur ? "url(#bgblur)" : undefined}>
        <rect x={-600} y={-600} width={VW + 1200} height={VH + 1200} fill={NIGHT} />
        <rect x={-600} y={-200} width={VW + 1200} height={GROUND + 200} fill={BRICK} />
        {Array.from({ length: 34 }, (_, r) => (
          <g key={r}>
            <path d={`M -600,${-200 + r * 50} L ${VW + 600},${-200 + r * 50}`} stroke={BRICK_LINE} strokeWidth={4} />
            {Array.from({ length: 16 }, (_, c) => <path key={c} d={`M ${-600 + c * 150 + (r % 2) * 75},${-200 + r * 50} l 0,50`} stroke={BRICK_LINE} strokeWidth={4} />)}
          </g>
        ))}
        {/* a drainpipe and a back door for depth */}
        <rect x={60} y={-200} width={34} height={GROUND + 200} fill="#23202b" stroke={INK} strokeWidth={5} />
        <rect x={720} y={980} width={250} height={500} fill="#1d1a24" stroke={INK} strokeWidth={6} />
        {wall}
        <rect x={-600} y={GROUND - 20} width={VW + 1200} height={VH} fill={GROUND_C} />
        <path d={`M -600,${GROUND - 20} L ${VW + 600},${GROUND - 20}`} stroke="#2b2836" strokeWidth={6} />
        <ellipse cx={360} cy={GROUND + 120} rx={260} ry={26} fill={PUDDLE} />
        <ellipse cx={BULB_X} cy={GROUND + 20} rx={420} ry={60} fill={BULB} opacity={0.1 * dim} />
      </g>
      {/* bulb + cone */}
      <g opacity={dim}>
        <path d={`M ${BULB_X},-300 L ${BULB_X + sway * 0.3},${BULB_Y - 30}`} stroke={INK} strokeWidth={5} />
        <path d={`M ${BULB_X + sway * 0.3},${BULB_Y} L ${BULB_X - 520},${GROUND} L ${BULB_X + 520},${GROUND} Z`} fill="url(#cone)" style={{ mixBlendMode: "screen" }} />
        <path d={`M ${BULB_X - 44 + sway * 0.3},${BULB_Y} Q ${BULB_X + sway * 0.3},${BULB_Y - 54} ${BULB_X + 44 + sway * 0.3},${BULB_Y} Z`} fill="#2c3040" stroke={INK} strokeWidth={5} />
        <circle cx={BULB_X + sway * 0.3} cy={BULB_Y + 8} r={15} fill={BULB} />
        <circle cx={BULB_X + sway * 0.3} cy={BULB_Y + 8} r={70} fill={BULB} opacity={0.25} filter="url(#soft)" />
      </g>
    </g>
  );
};

// ---------- props ----------
// a wall timer (in-scene text: the digits)
const Timer: React.FC<{ x: number; y: number; s?: number; text: string; red?: number; on?: boolean }> = ({ x, y, s = 1, text, red = 0, on = true }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-190} y={-62} width={380} height={124} rx={16} fill="#17151d" stroke={INK} strokeWidth={7} />
    <rect x={-172} y={-46} width={344} height={92} rx={8} fill="#0b0a0f" />
    <text x={0} y={26} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={74} fill={mix("#ffb54a", "#ff4b4b", red)} opacity={on ? 1 : 0.15} letterSpacing={2}>{text}</text>
    <rect x={-172} y={-46} width={344} height={92} rx={8} fill={mix("#ffb54a", "#ff4b4b", red)} opacity={on ? 0.08 : 0} />
  </g>
);
const Bundle: React.FC<{ x: number; y: number; s?: number; r?: number }> = ({ x, y, s = 1, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <rect x={-66} y={-30} width={132} height={60} rx={6} fill={BILL} stroke={INK} strokeWidth={4.5} />
    <rect x={-60} y={-24} width={120} height={48} rx={4} fill="none" stroke={BILL_D} strokeWidth={3} />
    <rect x={-14} y={-30} width={28} height={60} fill={BAND} stroke={INK} strokeWidth={3.5} />
    <circle cx={-38} cy={0} r={9} fill="none" stroke={BILL_D} strokeWidth={3} /><circle cx={38} cy={0} r={9} fill="none" stroke={BILL_D} strokeWidth={3} />
  </g>
);
// a pile of bundles (n = how many are visible), stacked as a mound around (x, y bottom)
const pileSpots = Array.from({ length: 90 }, (_, i) => {
  const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), inRow = i - (row * (row + 1)) / 2;
  const w = 9 - Math.min(8, row); // wide base, narrow top
  return { dx: (inRow % w - (w - 1) / 2) * 118 + (row % 2 ? 30 : -20) + (rnd("px" + i) - 0.5) * 30, dy: -row * 46 - Math.floor(inRow / w) * 20, r: (rnd("pr" + i) - 0.5) * 18 };
});
const Pile: React.FC<{ x: number; y: number; n: number; s?: number }> = ({ x, y, n, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {pileSpots.slice(0, Math.max(0, Math.round(n))).map((p, i) => <Bundle key={i} x={p.dx} y={p.dy - 30} r={p.r} />)}
  </g>
);
const Briefcase: React.FC<{ x: number; y: number; s?: number; open?: number }> = ({ x, y, s = 1, open = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -40,-150 q 0,-34 40,-34 q 40,0 40,34" fill="none" stroke={INK} strokeWidth={12} strokeLinecap="round" opacity={open > 0.1 ? 0 : 1} />
    {/* lid swings open upward */}
    <g transform={`rotate(${-open * 105} -140 -150)`}>
      <rect x={-140} y={-170} width={280} height={30} rx={10} fill={mix(WOOD, "#000", 0.15)} stroke={INK} strokeWidth={7} />
    </g>
    <rect x={-140} y={-150} width={280} height={150} rx={14} fill={WOOD} stroke={INK} strokeWidth={7} />
    <rect x={-20} y={-142} width={40} height={18} rx={4} fill={GOLD} stroke={INK} strokeWidth={4} />
    {open > 0.2 && <g>{[-80, 0, 80].map((dx, k) => <Bundle key={k} x={dx} y={-160 - k * 6} s={0.9} r={(k - 1) * 8} />)}</g>}
  </g>
);
// a gold door with a plaque; it slams (close 0..1) and gets chained + padlocked (lock 0..1)
const GoldDoor: React.FC<{ x: number; y: number; close: number; lock: number; glow?: number }> = ({ x, y, close, lock, glow = 1 }) => {
  const openW = lerp(240, 0, close);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-150} y={-560} width={300} height={560} fill="#0a0910" stroke={INK} strokeWidth={8} />
      <rect x={-140} y={-550} width={280} height={550} fill={BULB} opacity={0.35 * (1 - close) * glow} />
      <rect x={-140} y={-550} width={280 - openW} height={550} fill={GOLD} stroke={INK} strokeWidth={6} />
      {close > 0.95 && <g>
        <rect x={-110} y={-500} width={220} height={190} rx={8} fill="none" stroke={mix(GOLD, "#000", 0.3)} strokeWidth={5} />
        <rect x={-110} y={-280} width={220} height={230} rx={8} fill="none" stroke={mix(GOLD, "#000", 0.3)} strokeWidth={5} />
      </g>}
      {/* plaque */}
      <rect x={-90} y={-640} width={180} height={64} rx={10} fill={mix(GOLD, "#fff", 0.2)} stroke={INK} strokeWidth={5} />
      <text x={0} y={-594} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={42} fill={INK}>$1B</text>
      {/* chain + padlock */}
      {lock > 0 && <g opacity={clamp01(lock * 2)} transform={`translate(0 ${(1 - eout(clamp01(lock))) * -60})`}>
        <path d="M -150,-330 L 150,-250 M -150,-250 L 150,-330" stroke="#8b8f9c" strokeWidth={16} strokeDasharray="26 8" />
        <path d="M -30,-300 q 0,-50 30,-50 q 30,0 30,50" fill="none" stroke="#8b8f9c" strokeWidth={14} />
        <rect x={-46} y={-300} width={92} height={78} rx={12} fill="#9aa0ad" stroke={INK} strokeWidth={6} />
        <circle cx={0} cy={-268} r={9} fill={INK} />
      </g>}
    </g>
  );
};
// desk calendar: the page number is in-scene text
const Calendar: React.FC<{ x: number; y: number; s?: number; day: number; flip: number }> = ({ x, y, s = 1, day, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-110} y={-200} width={220} height={200} rx={10} fill="#f3eee4" stroke={INK} strokeWidth={6} />
    <rect x={-110} y={-200} width={220} height={52} rx={10} fill={CRIMSON} stroke={INK} strokeWidth={6} />
    {[-60, 0, 60].map((rx) => <circle key={rx} cx={rx} cy={-200} r={9} fill="#d7d2c8" stroke={INK} strokeWidth={4} />)}
    <text x={0} y={-40} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={100} fill={INK}>{day}</text>
    {flip > 0 && flip < 1 && <g transform={`translate(0 -148) scale(1 ${1 - flip * 2 > 0 ? 1 - flip * 2 : 0})`}><rect x={-108} y={0} width={216} height={146} fill="#e9e3d8" stroke={INK} strokeWidth={4} /></g>}
  </g>
);
const Smoke: React.FC<{ x: number; y: number; t: number; n?: number; spread?: number }> = ({ x, y, t, n = 14, spread = 300 }) => {
  if (t <= 0 || t > 40) return null;
  const k = t / 40;
  return <g>{Array.from({ length: n }, (_, i) => {
    const a = rnd("sa" + i) * Math.PI * 2, d = eout(k) * spread * (0.4 + rnd("sd" + i) * 0.6);
    return <circle key={i} cx={x + Math.cos(a) * d} cy={y + Math.sin(a) * d * 0.6 - k * 120} r={(40 + rnd("sr" + i) * 50) * (0.4 + k)} fill="#8a8796" stroke={INK} strokeWidth={4} opacity={(1 - k) * 0.9} />;
  })}</g>;
};
// bills flying away (spent)
const FlyingBills: React.FC<{ F: number; from: number; to: number; x: number; y: number }> = ({ F, from, to, x, y }) => (
  <g>{Array.from({ length: 26 }, (_, i) => {
    const t0 = from + ((to - from) * i) / 26, t = F - t0;
    if (t < 0 || t > 40) return null;
    const dir = rnd("fb" + i) > 0.5 ? 1 : -1, k = t / 40;
    return <g key={i} transform={`translate(${x + dir * k * (400 + rnd("fv" + i) * 300)} ${y - k * 700 + k * k * 300}) rotate(${t * 18 * dir})`}><rect x={-44} y={-20} width={88} height={40} rx={4} fill={BILL} stroke={INK} strokeWidth={4} /></g>;
  })}</g>
);

// ---------- cast ----------
type P = Partial<FigureProps> & { x: number; y: number };
const You: React.FC<P> = (p) => <Figure coat={TEAL} hair="tuft" {...p} />;
const Dealer: React.FC<P> = (p) => <Figure coat={CRIMSON} hair="none" glasses {...p} />;
const Him: React.FC<P> = (p) => <Figure coat={MUSTARD} hair="bun" hairColor="#2d2a33" {...p} />;

// ---------- shots ----------
const SHOTS: ShotDef[] = [
  // A · wide: you between the dealer and the man with the briefcase. The wall timer reads 0:05. "Me…" (he taps his chest) "…or him" (he points)
  { from: 0, to: 145, z0: 1.0, z1: 1.06, fx: 540, fy: 1100, render: (f) => {
    const F = f;
    const sec = Math.max(1, 5 - Math.floor(F / 30));
    return (
      <Hand F={F}><Cam k={1.2} cx={540} cy={1080}>
        <Alley F={F} wall={<Timer x={540} y={640} s={0.9} text={`0:0${sec}`} on={F % 30 < 24} />} />
        <Dealer x={210} y={GROUND} s={0.95} mood="sly" look={[10, 0]} blink={blinkAt(F, 1)} armR={keys(F, [[80, 10], [90, 60], [110, 60], [122, 92]])} elbowR={keys(F, [[80, 0], [90, -120], [110, -120], [122, 0]])} />
        <You x={540} y={GROUND + 40} s={1.0} mood={F > 100 ? "worried" : "neutral"} look={F > 118 ? [12, 0] : [-12, 0]} blink={blinkAt(F, 2)} sweat={ramp(F, 100, 130) * 0.8} />
        <Him x={870} y={GROUND} s={0.95} facing={-1} mood="happy" look={[-10, 0]} blink={blinkAt(F, 3)} armR={keys(F, [[118, 10], [128, 40]])} elbowR={keys(F, [[118, 0], [128, -30]])}
          holdR={<g transform="translate(0 112) scale(0.55)"><Briefcase x={0} y={0} /></g>} />
        <Rain F={F} />
      </Cam></Hand>
    );
  } },
  // B · medium on you: "Wait… what do you offer?"
  { from: 145, to: 205, z0: 1.0, z1: 1.06, fx: 540, fy: 1050, render: (f) => {
    const F = f + 145;
    return (
      <Hand F={F} amt={0.7}><Cam k={1.7} cx={560} cy={1090}>
        <Alley F={F} blur />
        <You x={560} y={GROUND + 40} s={1.0} facing={-1} mood="worried" look={[-10, -2]} blink={blinkAt(F, 4)} armR={keys(F, [[148, 10], [158, 70]])} elbowR={-30} />
        <Rain F={F} />
      </Cam></Hand>
    );
  } },
  // C · the dealer + a desk calendar: a bundle drops for every day, then the pages riffle ("for the rest of your life") and the stack climbs
  { from: 205, to: 380, z0: 1.0, z1: 1.08, fx: 540, fy: 1050, render: (f) => {
    const F = f + 205;
    const days = F < 262 ? 1 : F < 336 ? 1 + Math.floor((F - 262) / 26) : 4 + Math.floor(Math.pow(F - 336, 1.8));
    const flip = F < 262 ? 0 : F < 336 ? ((F - 262) % 26) / 10 : (F % 3) / 3;
    const stack = F < 262 ? 0 : F < 336 ? Math.min(3, 1 + Math.floor((F - 262) / 26)) : Math.min(16, 3 + (F - 336) * 0.4);
    return (
      <Hand F={F} amt={0.7}><Cam k={1.25} cx={540} cy={1060}>
        <Alley F={F} blur />
        <Dealer x={300} y={GROUND + 30} s={1.0} mood="happy" look={[12, -2]} blink={blinkAt(F, 5)} armR={keys(F, [[209, 10], [222, 70], [250, 70], [262, 30]])} elbowR={-40} />
        {/* a crate as a desk */}
        <rect x={560} y={1310} width={360} height={190} fill={WOOD} stroke={INK} strokeWidth={7} />
        <path d="M 560,1405 L 920,1405" stroke={mix(WOOD, "#000", 0.35)} strokeWidth={5} />
        <Calendar x={660} y={1310} s={0.8} day={Math.min(days, 99999)} flip={flip} />
        {Array.from({ length: Math.floor(stack) }, (_, i) => <Bundle key={i} x={830 + (rnd("st" + i) - 0.5) * 14} y={1280 - i * 40} s={0.95} r={(rnd("sr" + i) - 0.5) * 6} />)}
        {/* the bundle falling for today */}
        {F >= 256 && F < 336 && (() => { const t = ((F - 256) % 26) / 8; return t < 1 ? <Bundle x={830} y={lerp(700, 1280 - Math.floor(stack) * 40, eio(Math.min(1, t)))} s={0.95} /> : null; })()}
        <Rain F={F} />
      </Cam></Hand>
    );
  } },
  // D · close-up: you. "That's insane!" (eyes wide, a grin) "What's the catch?" (squint)
  { from: 380, to: 460, z0: 1.0, z1: 1.07, fx: 540, fy: 1000, render: (f) => {
    const F = f + 380;
    const sus = F > 426;
    return (
      <Hand F={F} amt={0.8}><Cam k={2.4} cx={540} cy={1080}>
        <Alley F={F} blur />
        <You x={540} y={GROUND + 40} s={1.0} mood={sus ? "sly" : F > 386 ? "surprised" : "happy"} look={sus ? [-8, 2] : [0, -4]} blink={blinkAt(F, 6)} headTilt={sus ? 6 : 0} bob={F > 388 && F < 420 ? Math.abs(Math.sin((F - 388) * 0.4)) * 6 : 0} />
        <Rain F={F} n={40} />
      </Cam></Hand>
    );
  } },
  // E · the dealer shrugs ("Nothing."). Behind him a gold door marked $1B slams shut and gets chained ("never become a billionaire")
  { from: 460, to: 562, z0: 1.0, z1: 1.07, fx: 600, fy: 1000, render: (f) => {
    const F = f + 460;
    const close = eio(ramp(F, 524, 532)), lock = ramp(F, 540, 552);
    return (
      <Hand F={F} amt={0.7}><Shake F={F} at={[532, 548]} amp={18}><Cam k={1.3} cx={560} cy={1060}>
        <Alley F={F} blur={false} wall={<GoldDoor x={700} y={GROUND - 20} close={close} lock={lock} />} />
        <Dealer x={300} y={GROUND + 30} s={1.0} mood={F > 520 ? "sly" : "neutral"} look={F > 520 ? [14, -4] : [0, 0]} blink={blinkAt(F, 7)}
          armL={keys(F, [[464, -10], [472, 60], [490, 60], [500, -10]])} elbowL={keys(F, [[464, 0], [472, -100], [500, 0]])} armR={keys(F, [[464, 10], [472, 60], [490, 60], [500, 10]])} elbowR={keys(F, [[464, 0], [472, -100], [500, 0]])} />
        <Rain F={F} />
      </Cam></Shake></Hand>
    );
  } },
  // F · medium: you turn to the man with the briefcase: "Okay… and what does he offer?"
  { from: 562, to: 635, z0: 1.0, z1: 1.06, fx: 540, fy: 1050, render: (f) => {
    const F = f + 562;
    return (
      <Hand F={F} amt={0.7}><Cam k={1.5} cx={640} cy={1100}>
        <Alley F={F} blur />
        <You x={470} y={GROUND + 40} s={1.0} mood="neutral" look={[12, -2]} blink={blinkAt(F, 8)} />
        <Him x={880} y={GROUND} s={0.95} facing={-1} mood="happy" look={[-8, 0]} blink={blinkAt(F, 9)} armR={40} elbowR={-30} holdR={<g transform="translate(0 112) scale(0.55)"><Briefcase x={0} y={0} /></g>} />
        <Rain F={F} />
      </Cam></Hand>
    );
  } },
  // G · the briefcase opens ("one hundred million") and money erupts into a mountain ("Right now." it lands)
  { from: 635, to: 780, z0: 1.0, z1: 1.08, fx: 540, fy: 1100, render: (f) => {
    const F = f + 635;
    const open = eout(ramp(F, 698, 706));
    const n = F < 704 ? 0 : Math.min(90, (F - 704) * 1.9);
    return (
      <Hand F={F} amt={0.7}><Shake F={F} at={[704, 756]} amp={16}><Cam k={1.2} cx={540} cy={1080}>
        <Alley F={F} blur />
        <Him x={830} y={GROUND} s={1.0} facing={-1} mood={F > 700 ? "happy" : "sly"} look={[-10, 4]} blink={blinkAt(F, 10)} armR={keys(F, [[640, 30], [690, 30], [700, 70]])} elbowR={-20} />
        <Pile x={480} y={GROUND + 30} n={n} s={0.85} />
        <Briefcase x={480} y={GROUND + 30} s={0.9} open={open} />
        {F > 704 && F < 760 && Array.from({ length: 10 }, (_, i) => { const t = (F - 704 - i * 4) / 18; return t > 0 && t < 1 ? <Bundle key={i} x={480 + (rnd("gx" + i) - 0.5) * 500 * t} y={GROUND - 120 - Math.sin(t * Math.PI) * 500} s={0.8} r={t * 200 * (i % 2 ? 1 : -1)} /> : null; })}
        <Glint x={420} y={1100} t={ramp(F, 756, 776)} r={60} />
        <Rain F={F} />
      </Cam></Shake></Hand>
    );
  } },
  // H · you, overjoyed, already reaching for it: "That's an easy choice!"
  { from: 780, to: 832, z0: 1.0, z1: 1.06, fx: 540, fy: 1000, render: (f) => {
    const F = f + 780;
    return (
      <Hand F={F} amt={0.8}><Cam k={2.0} cx={600} cy={1110}>
        <Alley F={F} blur />
        <You x={540} y={GROUND + 40} s={1.0} mood="happy" look={[14, -2]} blink={blinkAt(F, 11)} armR={keys(F, [[782, 10], [796, 85]])} elbowR={-10} armL={keys(F, [[782, -10], [796, 60]])} bob={Math.abs(Math.sin(F * 0.3)) * 5} />
        <Rain F={F} n={40} />
      </Cam></Hand>
    );
  } },
  // I · close-up: the dealer raises one finger. "There's one problem." The bulb dims
  { from: 832, to: 870, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 832;
    return (
      <Hand F={F} amt={0.8}><Cam k={2.4} cx={560} cy={1080}>
        <Alley F={F} blur dim={keys(F, [[832, 1], [840, 0.55]])} />
        <Dealer x={540} y={GROUND + 30} s={1.0} mood="sly" look={[0, 0]} blink={blinkAt(F, 12)} armR={keys(F, [[832, 20], [840, 150]])} elbowR={-20} />
        <Rain F={F} n={40} />
      </Cam></Hand>
    );
  } },
  // J · close-up: you freeze. "What problem?"
  { from: 870, to: 905, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 870;
    return (
      <Hand F={F} amt={0.8}><Cam k={2.4} cx={540} cy={1080}>
        <Alley F={F} blur dim={0.55} />
        <You x={540} y={GROUND + 40} s={1.0} mood="worried" look={[-10, 0]} blink={1} sweat={ramp(F, 876, 890)} />
        <Rain F={F} n={40} />
      </Cam></Hand>
    );
  } },
  // K · the timer flips to 24:00:00 and races down while you throw money away as fast as you can;
  //     at zero ("lose everything") the rest of the pile goes up in smoke
  { from: 905, to: 1075, z0: 1.0, z1: 1.06, fx: 540, fy: 1100, render: (f) => {
    const F = f + 905;
    const left = Math.max(0, 1 - ramp(F, 910, 1040)); const secs = Math.round(left * 24 * 3600);
    const hh = String(Math.floor(secs / 3600)).padStart(2, "0"), mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0"), ss = String(secs % 60).padStart(2, "0");
    const zero = F >= 1040;
    const n = zero ? (F < 1046 ? 60 : 0) : 90 - ramp(F, 930, 1040) * 30;
    return (
      <Hand F={F} amt={0.8}><Shake F={F} at={[1046]} amp={24}><Cam k={1.05} cx={540} cy={1000}>
        <Alley F={F} wall={<Timer x={540} y={640} s={1.05} text={`${hh}:${mm}:${ss}`} red={zero ? 1 : ramp(F, 1000, 1040)} on={!zero || F % 8 < 5} />} />
        <Pile x={540} y={GROUND + 30} n={n} s={0.8} />
        <FlyingBills F={F} from={935} to={1040} x={420} y={1180} />
        <You x={330} y={GROUND + 40} s={1.0} mood={zero ? "sad" : "worried"} look={zero ? [10, 6] : [10, -10]} blink={blinkAt(F, 13)} sweat={zero ? 0.3 : 1}
          armR={zero ? 10 : 50 + Math.sin(F * 0.6) * 70} elbowR={zero ? 0 : -30} armL={zero ? -10 : 30 + Math.cos(F * 0.6) * 60} />
        <Smoke x={560} y={1350} t={F - 1046} n={16} spread={360} />
        <Rain F={F} />
      </Cam></Shake></Hand>
    );
  } },
  // L · close-up: the dealer leans in. "So… who are you choosing?"
  { from: 1075, to: 1145, z0: 1.0, z1: 1.1, fx: 540, fy: 1000, render: (f) => {
    const F = f + 1075;
    return (
      <Hand F={F} amt={0.8}><Cam k={2.4} cx={560} cy={1080}>
        <Alley F={F} blur />
        <Dealer x={560} y={GROUND + 30} s={1.0} mood="sly" look={[-12, 2]} blink={blinkAt(F, 14)} headTilt={keys(F, [[1080, 0], [1110, -10]])} />
        <Rain F={F} n={40} />
      </Cam></Hand>
    );
  } },
  // M · extreme close-up: you. "I…"
  { from: 1145, to: 1162, z0: 1.0, z1: 1.05, fx: 540, fy: 980, render: (f) => {
    const F = f + 1145;
    return (
      <Hand F={F} amt={0.6}><Cam k={3.0} cx={540} cy={1110}>
        <Alley F={F} blur />
        <You x={540} y={GROUND + 40} s={1.0} mood="worried" look={[8, 0]} blink={1} sweat={1} />
      </Cam></Hand>
    );
  } },
  // N · the dealer turns to us; the camera punches in on "YOU." ("No. YOU. The one watching this.")
  { from: 1162, to: CARD_AT, z0: 1.0, z1: 1.12, fx: 540, fy: 1000, render: (f) => {
    const F = f + 1162;
        return (
      <Hand F={F} amt={0.8}><Shake F={F} at={[1187]} amp={14}><Cam k={lerp(1.9, 2.9, eout(ramp(F, 1184, 1190)))} cx={540} cy={lerp(1060, 1110, eout(ramp(F, 1184, 1190)))}>
        <Alley F={F} blur />
        <Dealer x={540} y={GROUND + 30} s={1.0} mood="sly" look={F < 1180 ? [-12, 0] : [0, 4]} headTilt={F < 1180 ? 0 : -4} blink={blinkAt(F, 15)} />
      </Cam>
        </Shake></Hand>
    );
  } },
  // O · the choice card (requested): the two offers slide in on their words, "COMMENT 1 OR 2!" pops after the last word
  { from: CARD_AT, to: FILM_FRAMES, z0: 1.0, z1: 1.03, fx: 540, fy: 900, render: (f) => {
    const F = f + CARD_AT;
    return (
      <g>
        <Alley F={F} dim={0.8} blur />
        <rect width={VW} height={VH} fill="#07080d" opacity={0.45} />
        <EndCard F={F} />
        <Dealer x={290} y={1600} s={0.9} mood="sly" look={[4, -10]} blink={blinkAt(F, 16)} armR={keys(F, [[1252, 10], [1262, 150]])} elbowR={-10} />
        <Him x={790} y={1600} s={0.9} facing={-1} mood="happy" look={[-4, -10]} blink={blinkAt(F, 17)} armR={keys(F, [[1300, 30], [1310, 60]])} elbowR={-40} holdR={<g transform="translate(0 102) scale(0.5)"><Briefcase x={0} y={0} /></g>} />
        <Rain F={F} n={50} />
      </g>
    );
  } },
];

const Card: React.FC<{ x: number; y: number; w: number; h: number; fill: string; num: string; big: string; small: string; k: number }> = ({ x, y, w, h, fill, num, big, small, k }) => (
  <g transform={`translate(${x + w / 2} ${y + h / 2}) scale(${k}) translate(${-w / 2} ${-h / 2})`} opacity={clamp01(k * 2)}>
    <rect x={8} y={12} width={w} height={h} rx={34} fill="#000" opacity={0.35} />
    <rect width={w} height={h} rx={34} fill={fill} stroke={INK} strokeWidth={8} />
    <text x={w / 2} y={118} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={110} fill="#fff">{num}</text>
    <text x={w / 2} y={222} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={big.length > 12 ? 46 : 50} fill="#fff">{big}</text>
    <text x={w / 2} y={284} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={32} fill="#fff" opacity={0.85}>{small}</text>
  </g>
);
const EndCard: React.FC<{ F: number }> = ({ F }) => {
  const t = pop(F, CARD_AT + 2, 12), c1 = pop(F, 1252, 12), c2 = pop(F, 1299, 12), cm = pop(F, 1352, 12);
  const pulse = 1 + (F > 1366 ? Math.sin((F - 1366) * 0.18) * 0.03 : 0);
  return (
    <g>
      <g opacity={clamp01(t * 2)} transform={`translate(540 300) scale(${t}) translate(-540 -300)`}>
        <text x={540} y={330} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={84} fill="#fff" stroke={INK} strokeWidth={16} paintOrder="stroke" strokeLinejoin="round">WHO DO YOU</text>
        <text x={540} y={428} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={84} fill="#fff" stroke={INK} strokeWidth={16} paintOrder="stroke" strokeLinejoin="round">CHOOSE?</text>
      </g>
      <Card x={60} y={500} w={460} h={330} fill="#1f5a3f" num="1" big="$10,000 / DAY" small="Forever" k={c1} />
      <Card x={560} y={500} w={460} h={330} fill="#2a4f8a" num="2" big="$100 MILLION" small="24 hours to spend" k={c2} />
      <g opacity={clamp01(cm * 2)} transform={`translate(540 960) scale(${cm * pulse}) translate(-540 -960)`}>
        <rect x={170} y={898} width={740} height={116} rx={58} fill="#fbfbf8" stroke={INK} strokeWidth={8} />
        <text x={540} y={980} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={64} fill={INK}>COMMENT 1 OR 2!</text>
      </g>
    </g>
  );
};

export const FiveSecondsFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 14, FILM_FRAMES - 1), f >= 903 && f < 905 ? 1 : 0);
  return (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/five-seconds/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_city_night" ambVol={0.5} sfx={SFX} />
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
          <filter id="bgblur"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BULB} stopOpacity="0.4" /><stop offset="1" stopColor={BULB} stopOpacity="0.04" /></linearGradient>
          <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#05070d" stopOpacity="0" /><stop offset="1" stopColor="#05070d" stopOpacity="0.6" /></radialGradient>
          <linearGradient id="capShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#05070d" stopOpacity="0" /><stop offset="0.4" stopColor="#05070d" stopOpacity="0.45" /><stop offset="1" stopColor="#05070d" stopOpacity="0.55" /></linearGradient>
        </defs>
      </svg>
      <Shots f={f} shots={SHOTS} />
      <svg width={VW} height={VH} style={{ position: "absolute", inset: 0 }}>
        <rect width={VW} height={VH} fill="url(#vig)" />
        {f < CARD_AT && <rect x={0} y={1280} width={VW} height={VH - 1280} fill="url(#capShade)" />}
      </svg>
      <Captions f={f} words={WORDS} chunks={CHUNKS} hide={f >= CARD_AT} />
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};

// ---------- 9:16 cover / thumbnail: the dealer and the man with the money, you sweating between them, the two offers above ----------
export const FiveSecondsThumb: React.FC = () => {
  const F = 300;
  return (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
          <filter id="bgblur"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BULB} stopOpacity="0.45" /><stop offset="1" stopColor={BULB} stopOpacity="0.05" /></linearGradient>
          <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#05070d" stopOpacity="0" /><stop offset="1" stopColor="#05070d" stopOpacity="0.6" /></radialGradient>
        </defs>
      </svg>
      <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", inset: 0 }}>
        <Cam k={1.35} cx={540} cy={1190}>
          <Alley F={F} />
          <Pile x={800} y={GROUND + 40} n={45} s={0.6} />
          <Dealer x={250} y={GROUND + 20} s={1.0} mood="sly" look={[10, -4]} blink={1} armR={70} elbowR={-40} />
          <Him x={835} y={GROUND + 20} s={1.0} facing={-1} mood="happy" look={[-10, -4]} blink={1} armR={45} elbowR={-30} holdR={<g transform="translate(0 112) scale(0.55)"><Briefcase x={0} y={0} open={1} /></g>} />
          <You x={540} y={GROUND + 120} s={1.15} mood="worried" look={[0, -6]} blink={1} sweat={1} />
        </Cam>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <rect width={VW} height={820} fill="#07080d" opacity={0.35} />
        <text x={540} y={250} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={96} fill="#fff" stroke={INK} strokeWidth={18} paintOrder="stroke" strokeLinejoin="round">WHO DO YOU</text>
        <text x={540} y={360} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={96} fill="#fff" stroke={INK} strokeWidth={18} paintOrder="stroke" strokeLinejoin="round">CHOOSE?</text>
        <Card x={60} y={430} w={460} h={330} fill="#1f5a3f" num="1" big="$10,000 / DAY" small="Forever" k={1} />
        <Card x={560} y={430} w={460} h={330} fill="#2a4f8a" num="2" big="$100 MILLION" small="24 hours to spend" k={1} />
      </svg>
    </AbsoluteFill>
  );
};
