import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { blinkAt, Captions, CAPTION_FONT, clamp01, eio, eout, Figure, FigureProps, Glint, INK, keys, lerp, mix, pop, ramp, rnd, ShotDef, Shots, Sfx, Soundtrack, VH, VW } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "The $20 Auction" (9:16, 1080x1920). A professor auctions a $20 bill; the catch: second place pays too and gets nothing.
// The bids are acted out on paddles (the only in-scene text, timed to the words) while the class drops out row by row,
// until only you (teal) and a rival (orange) are left. Fact: Bazerman & Neale, Negotiating Rationally (1992): their most
// successful auction sold a $20 bill for $407 in total (final bids $204 and $203).
// Narration (ElevenLabs eleven_v4, "James – Husky, Engaging and Bold") is mixed in AFTER render (ElevenLabs sandbox), at +15 frames.
// Key frames: twenty-dollar f56 · Bid on it f98 · one dollar f124 · One catch f174 · second place pays f208 · nothing f294 ·
// Five f327 · Ten f355 · Nineteen f380 · Twenty f411 · only two f459 · quits f525 · loses f545 · nobody quits f577–620 ·
// Fifty f635 · A hundred f662 · Bazerman f720 · two hundred and four f788–822 · two hundred and three f876–907 · nothing f928 ·
// So… f955 · when would you have stopped f983–1015.

export const FILM_FRAMES = VOICE_END + 92; // 1107

export const SFX: Sfx[] = [
  [44, "sfx_whoosh", 0.25], [93, "sfx_whoosh", 0.2], [124, "sfx_pop", 0.35], [130, "sfx_pop", 0.3], [137, "sfx_pop", 0.3],
  [168, "sfx_whoosh", 0.2], [176, "sfx_tick", 0.3], [262, "sfx_coin", 0.35], [294, "sfx_thud", 0.3],
  [313, "sfx_whoosh", 0.2], [325, "sfx_pop", 0.35], [353, "sfx_pop", 0.35], [378, "sfx_pop", 0.35], [409, "sfx_pop", 0.4],
  [438, "sfx_whoosh", 0.2], [545, "sfx_thud", 0.35], [577, "sfx_tick", 0.3], [600, "sfx_pop", 0.4],
  [630, "sfx_whoosh", 0.22], [635, "sfx_pop", 0.45], [662, "sfx_pop", 0.45], [664, "sfx_thud", 0.35],
  [692, "sfx_whoosh", 0.22], [788, "sfx_reveal_hit", 0.4], [818, "sfx_money", 0.4],
  [843, "sfx_whoosh", 0.2], [876, "sfx_pop", 0.35], [902, "sfx_coin", 0.35], [928, "sfx_gulp", 0.35],
  [940, "sfx_whoosh", 0.22], [1000, "sfx_ding", 0.25],
];

// palette: a dark lecture hall, ONE spotlight on the stage. Costumes: you teal, the rival orange, the professor plum.
const HALL = "#121522", WALL = "#1a1e2e", BOARD = "#1f3a32", BOARD_FRAME = "#5a4632", STAGE = "#3a2e2a", STAGE_EDGE = "#2a211e";
const SEAT = "#262a3b", SEAT_D = "#1c1f2c", SPOT = "#ffe7b0";
const TEAL = "#1fb3a3", ORANGE = "#e8772e", PLUM = "#8e4fb0";
const BILL = "#8db58a", BILL_D = "#5f8a5c", STUDENT = "#56627e", STUDENT_HEAD = "#d6d9e2";
const GROUND = 1480;

const Cam: React.FC<{ k?: number; cx?: number; cy?: number; children: React.ReactNode }> = ({ k = 1, cx = VW / 2, cy = VH / 2, children }) => (
  <g transform={`translate(${VW / 2 - cx * k} ${VH / 2 - cy * k}) scale(${k})`}>{children}</g>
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
// dust floating in the spotlight
const Dust: React.FC<{ F: number; n?: number }> = ({ F, n = 40 }) => (
  <g>{Array.from({ length: n }, (_, i) => {
    const x = (rnd("dx" + i) * VW + Math.sin(F * 0.01 + i) * 40 + VW) % VW, y = (rnd("dy" + i) * VH - F * (0.6 + rnd("ds" + i)) + VH * 4) % VH;
    return <circle key={i} cx={x} cy={y} r={2 + rnd("dr" + i) * 3} fill="#fff3d6" opacity={0.25 + 0.25 * Math.sin(F * 0.05 + i)} />;
  })}</g>
);

// ---------- sets ----------
// the stage: blackboard, a podium, a spotlight from above
const Stage: React.FC<{ F: number; blur?: boolean; dim?: number; children?: React.ReactNode }> = ({ F, blur, dim = 1, children }) => (
  <g>
    <g filter={blur ? "url(#bgblur)" : undefined}>
      <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={HALL} />
      <rect x={-800} y={-200} width={VW + 1600} height={GROUND + 200} fill={WALL} />
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={-800 + i * 240} y={-200} width={14} height={GROUND + 200} fill="#161a28" />)}
      <rect x={120} y={640} width={840} height={440} rx={8} fill={BOARD} stroke={BOARD_FRAME} strokeWidth={18} />
      {[0, 1, 2].map((k) => <path key={k} d={`M ${200 + k * 60},${720 + k * 90} q 120,-40 260,0 t 240,10`} stroke="#d8e4dc" strokeWidth={6} fill="none" opacity={0.25} strokeLinecap="round" />)}
      <rect x={-800} y={GROUND - 20} width={VW + 1600} height={60} fill={STAGE_EDGE} />
      <rect x={-800} y={GROUND - 40} width={VW + 1600} height={30} fill={STAGE} stroke={INK} strokeWidth={6} />
      <rect x={-800} y={GROUND + 40} width={VW + 1600} height={VH} fill="#0d0f18" />
      <ellipse cx={540} cy={GROUND - 20} rx={330} ry={44} fill={SPOT} opacity={0.14 * dim} />
    </g>
    <path d={`M 470,-300 L 610,-300 L 900,${GROUND - 20} L 180,${GROUND - 20} Z`} fill="url(#cone)" opacity={dim} style={{ mixBlendMode: "screen" }} />
    {children}
    <Dust F={F} />
  </g>
);
// the seats: tiers of seat-backs, students sitting in rows (heads only, seen from the stage side)
const SEAT_ROWS = [880, 1060, 1240, 1420];
const Seats: React.FC<{ F: number; blur?: boolean; standing?: (row: number, col: number) => number; children?: React.ReactNode }> = ({ F, blur, standing, children }) => (
  <g>
    <g filter={blur ? "url(#bgblur)" : undefined}>
      <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={HALL} />
      <rect x={-800} y={-200} width={VW + 1600} height={900} fill={WALL} />
      {[0, 1, 2].map((k) => <rect key={k} x={100 + k * 330} y={240} width={220} height={300} rx={6} fill="#20253a" stroke={INK} strokeWidth={6} />)}
      <ellipse cx={540} cy={1000} rx={700} ry={500} fill={SPOT} opacity={0.05} />
    </g>
    {SEAT_ROWS.map((ry, r) => (
      <g key={r}>
        {Array.from({ length: 7 }, (_, c) => {
          const x = 60 + c * 160 + (r % 2) * 40;
          const up = standing ? standing(r, c) : 0;
          return (
            <g key={c}>
              <g transform={`translate(${x} ${ry - 40 - up * 40})`}><Student x={0} y={0} s={1.1} facing /></g>
              {up > 0.5 && <Paddle x={x + 50} y={ry - 150 - up * 40} text="" s={0.55} />}
            </g>
          );
        })}
        <rect x={-800} y={ry} width={VW + 1600} height={120} fill={SEAT} stroke={INK} strokeWidth={6} />
        <rect x={-800} y={ry + 120} width={VW + 1600} height={60} fill={SEAT_D} />
      </g>
    ))}
    {children}
    <Dust F={F} n={25} />
  </g>
);

// ---------- props ----------
const Student: React.FC<{ x: number; y: number; s?: number; facing?: boolean }> = ({ x, y, s = 1, facing }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -30,48 Q -30,8 0,6 Q 30,8 30,48 Z" fill={STUDENT} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    <circle cx={0} cy={-18} r={26} fill={STUDENT_HEAD} stroke={INK} strokeWidth={4} />
    {facing && <g><circle cx={-8} cy={-20} r={3.5} fill={INK} /><circle cx={8} cy={-20} r={3.5} fill={INK} /></g>}
  </g>
);
// a bidding paddle: round white card on a stick; the bid is in-scene text
const Paddle: React.FC<{ x: number; y: number; text: string; s?: number; r?: number; k?: number; color?: string }> = ({ x, y, text, s = 1, r = 0, k = 1, color = "#fbfbf8" }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s * k})`} opacity={clamp01(k * 2)}>
    <rect x={-9} y={0} width={18} height={170} rx={6} fill="#7a5a3c" stroke={INK} strokeWidth={5} />
    <circle cx={0} cy={-60} r={92} fill={color} stroke={INK} strokeWidth={8} />
    {text && <text x={0} y={-36} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={text.length > 3 ? 62 : 74} fill={INK}>{text}</text>}
  </g>
);
const Bill: React.FC<{ x: number; y: number; s?: number; r?: number }> = ({ x, y, s = 1, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <rect x={-120} y={-52} width={240} height={104} rx={8} fill={BILL} stroke={INK} strokeWidth={6} />
    <rect x={-108} y={-40} width={216} height={80} rx={5} fill="none" stroke={BILL_D} strokeWidth={4} />
    <ellipse cx={0} cy={0} rx={30} ry={34} fill="#c3dcc0" stroke={BILL_D} strokeWidth={4} />
    <text x={-70} y={-8} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={30} fill={BILL_D}>20</text>
    <text x={72} y={34} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={30} fill={BILL_D}>20</text>
  </g>
);
const CashStack: React.FC<{ x: number; y: number; n: number; s?: number }> = ({ x, y, n, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => (
      <g key={i} transform={`translate(${(rnd("cs" + i) - 0.5) * 12} ${-i * 18})`}>
        <rect x={-70} y={-18} width={140} height={34} rx={5} fill={BILL} stroke={INK} strokeWidth={4} />
        <rect x={-12} y={-18} width={24} height={34} fill="#efe6c8" stroke={INK} strokeWidth={3} />
      </g>
    ))}
  </g>
);
const Jar: React.FC<{ x: number; y: number; fill: number }> = ({ x, y, fill }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-90} y={-200} width={180} height={200} rx={26} fill="#9fc2d8" opacity={0.18} stroke={INK} strokeWidth={6} />
    <rect x={-82} y={-8 - 170 * clamp01(fill)} width={164} height={170 * clamp01(fill)} rx={18} fill={BILL} opacity={0.9} />
    <rect x={-100} y={-222} width={200} height={28} rx={8} fill="#6c7180" stroke={INK} strokeWidth={6} />
  </g>
);
const Podium: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M -130,-300 L 130,-300 L 110,0 L -110,0 Z" fill="#4a3a30" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <rect x={-150} y={-330} width={300} height={40} rx={8} fill="#5a4838" stroke={INK} strokeWidth={7} />
  </g>
);

// ---------- cast ----------
type P = Partial<FigureProps> & { x: number; y: number };
const You: React.FC<P> = (p) => <Figure coat={TEAL} hair="tuft" {...p} />;
const Rival: React.FC<P> = (p) => <Figure coat={ORANGE} hair="bun" hairColor="#3a2a22" {...p} />;
const Prof: React.FC<P> = (p) => <Figure coat={PLUM} hair="none" glasses {...p} />;

// ---------- shots ----------
const SHOTS: ShotDef[] = [
  // A · the professor walks to the spotlight and holds up a $20 bill ("twenty-dollar bill")
  { from: 0, to: 95, z0: 1.0, z1: 1.08, fx: 540, fy: 1100, render: (f) => {
    const F = f;
    const lift = eout(ramp(F, 44, 58));
    return (
      <Hand F={F}><Cam k={1.15} cx={540} cy={1120}>
        <Stage F={F}>
          <Podium x={780} y={GROUND - 30} />
          <Prof x={480} y={GROUND - 20} s={1.15} mood={F > 50 ? "sly" : "neutral"} look={[0, -2]} blink={blinkAt(F, 1)}
            armR={lerp(10, 165, lift)} elbowR={-10} holdR={lift > 0.2 ? <Bill x={80} y={-30} s={0.75} r={-8} /> : undefined} />
          <Glint x={560} y={520} t={ramp(F, 58, 78)} r={60} />
        </Stage>
      </Cam></Hand>
    );
  } },
  // B · the class: "Bid on it. Start at one dollar." Paddles pop up all over the room
  { from: 95, to: 170, z0: 1.0, z1: 1.06, fx: 540, fy: 1100, render: (f) => {
    const F = f + 95;
    const up = (r: number, c: number) => { const t = 120 + rnd(`u${r}${c}`) * 34; return eout(ramp(F, t, t + 6)) * (rnd(`p${r}${c}`) > 0.35 ? 1 : 0); };
    return (
      <Hand F={F}><Cam k={1.05} cx={540} cy={1100}>
        <Seats F={F} standing={up}>
          <Paddle x={330} y={1120 - pop(F, 124, 8) * 60} text="$1" s={0.9} k={pop(F, 124, 8)} r={-6} />
        </Seats>
      </Cam></Hand>
    );
  } },
  // C · "One catch…" the professor raises a finger; a second-place student pays into a jar and gets nothing
  { from: 170, to: 315, z0: 1.0, z1: 1.07, fx: 540, fy: 1100, render: (f) => {
    const F = f + 170;
    const walk = eio(ramp(F, 214, 250)), drop = ramp(F, 252, 268), back = eio(ramp(F, 282, 310));
    const sx = lerp(lerp(-80, 400, walk), -60, back);
    return (
      <Hand F={F}><Cam k={1.15} cx={560} cy={1120}>
        <Stage F={F}>
          <Prof x={760} y={GROUND - 20} s={1.15} facing={-1} mood="sly" look={[-8, 0]} blink={blinkAt(F, 2)} armR={keys(F, [[172, 20], [180, 160], [205, 160], [214, 40]])} elbowR={-10}
            holdR={F > 214 ? <Bill x={80} y={-20} s={0.6} /> : undefined} />
          <Jar x={590} y={GROUND - 40} fill={0.15 + drop * 0.25} />
          <g transform={`translate(${sx} 0)`}>
            <Figure coat={STUDENT} hair="none" x={0} y={GROUND - 20} s={1.05} facing={back > 0 ? -1 : 1} walk={walk > 0 && walk < 1 ? F * 0.35 : back > 0 && back < 1 ? F * 0.35 : 0}
              mood={F > 280 ? "sad" : "neutral"} look={[8, 0]} blink={blinkAt(F, 3)} armR={keys(F, [[244, 10], [252, 70], [268, 70], [276, 10]])}
              holdR={F < 262 && F > 230 ? <g transform="scale(0.45)"><CashStack x={0} y={40} n={3} /></g> : undefined} />
          </g>
        </Stage>
      </Cam></Hand>
    );
  } },
  // D · the bidding climbs: Five · Ten · Nineteen · Twenty — the class drops out row by row (paddles down)
  { from: 315, to: 440, z0: 1.0, z1: 1.1, fx: 540, fy: 1100, render: (f) => {
    const F = f + 315;
    const bids: [number, string, number, number][] = [[325, "$5", 250, 960], [353, "$10", 820, 1150], [378, "$19", 300, 1320], [409, "$20", 780, 960]];
    const cur = bids.filter(([t]) => F >= t).pop();
    const drop = ramp(F, 330, 430);
    const up = (r: number, c: number) => (rnd(`p${r}${c}`) > 0.35 && rnd(`d${r}${c}`) > drop ? 1 : 0);
    return (
      <Hand F={F}><Shake F={F} at={[409]} amp={10}><Cam k={1.05} cx={540} cy={1100}>
        <Seats F={F} standing={up}>
          {cur && <Paddle x={cur[2]} y={cur[3] - 20} text={cur[1]} s={1.1} k={pop(F, cur[0], 8)} r={(cur[2] > 540 ? 1 : -1) * 6} />}
        </Seats>
      </Cam></Shake></Hand>
    );
  } },
  // E · only two are left: you (teal) and the rival (orange). "Whoever quits… loses. So nobody quits." Both raise again
  { from: 440, to: 630, z0: 1.0, z1: 1.08, fx: 540, fy: 1100, render: (f) => {
    const F = f + 440;
    const both = pop(F, 600, 8);
    return (
      <Hand F={F}><Shake F={F} at={[545]} amp={12}><Cam k={1.25} cx={540} cy={1150}>
        <Seats F={F} blur>
          <You x={290} y={GROUND + 40} s={1.15} mood={F > 540 ? "worried" : "neutral"} look={[14, -2]} blink={blinkAt(F, 4)} sweat={ramp(F, 520, 560)}
            armR={F > 596 ? 160 : 20} elbowR={-10} holdR={F > 596 ? <g transform="scale(0.8)"><Paddle x={0} y={-60} text="" k={both} /></g> : undefined} />
          <Rival x={800} y={GROUND + 40} s={1.15} facing={-1} mood={F > 540 ? "sly" : "neutral"} look={[-14, -2]} blink={blinkAt(F, 5)} sweat={ramp(F, 540, 580) * 0.6}
            armR={F > 596 ? 160 : 20} elbowR={-10} holdR={F > 596 ? <g transform="scale(-0.8 0.8)"><Paddle x={0} y={-60} text="" k={both} /></g> : undefined} />
        </Seats>
      </Cam></Shake></Hand>
    );
  } },
  // F · inserts: "Fifty." (you) "A hundred." (rival) — paddles slam up
  { from: 630, to: 692, z0: 1.0, z1: 1.1, fx: 540, fy: 1000, render: (f) => {
    const F = f + 630;
    const second = F >= 660;
    return (
      <Hand F={F} amt={0.8}><Shake F={F} at={[635, 662]} amp={18}><Cam k={1.9} cx={second ? 820 : 280} cy={1060}>
        <Seats F={F} blur>
          <You x={290} y={GROUND + 40} s={1.15} mood="worried" look={[12, -6]} blink={blinkAt(F, 6)} sweat={1} armR={160} elbowR={-10} holdR={<g transform="scale(0.8)"><Paddle x={0} y={-60} text="$50" k={pop(F, 635, 6)} /></g>} />
          <Rival x={800} y={GROUND + 40} s={1.15} facing={-1} mood="sly" look={[-12, -6]} blink={blinkAt(F, 7)} sweat={0.6} armR={160} elbowR={-10} holdR={second ? <g transform="scale(-0.8 0.8)"><Paddle x={0} y={-60} text="$100" k={pop(F, 662, 6)} /></g> : undefined} />
        </Seats>
      </Cam></Shake></Hand>
    );
  } },
  // G · the stage: the rival's paddle flips to $204 ("two hundred and four dollars"), cash piles up at the professor's feet
  { from: 692, to: 845, z0: 1.0, z1: 1.08, fx: 540, fy: 1100, render: (f) => {
    const F = f + 692;
    const pile = lerp(2, 22, eio(ramp(F, 700, 830)));
    return (
      <Hand F={F}><Shake F={F} at={[790]} amp={14}><Cam k={1.15} cx={540} cy={1130}>
        <Stage F={F}>
          <Prof x={420} y={GROUND - 20} s={1.15} mood="happy" look={[10, 0]} blink={blinkAt(F, 8)} armR={150} elbowR={-10} holdR={<Bill x={80} y={-20} s={0.7} r={-8} />} />
          <CashStack x={300} y={GROUND - 30} n={pile} s={0.8} />
          <CashStack x={190} y={GROUND - 30} n={pile * 0.7} s={0.8} />
          <Rival x={840} y={GROUND - 20} s={1.15} facing={-1} mood="sly" look={[-10, -4]} blink={blinkAt(F, 9)} sweat={0.7} armR={160} elbowR={-10}
            holdR={<g transform="scale(-0.8 0.8)"><Paddle x={0} y={-60} text={F >= 788 ? "$204" : "$150"} k={F >= 788 ? pop(F, 788, 6) : 1} /></g>} />
          <Glint x={480} y={560} t={ramp(F, 818, 838)} r={50} />
        </Stage>
      </Cam></Shake></Hand>
    );
  } },
  // H · you: your paddle says $203. You pay into the jar… and get nothing (empty mittens)
  { from: 845, to: 940, z0: 1.0, z1: 1.08, fx: 540, fy: 1050, render: (f) => {
    const F = f + 845;
    const pay = ramp(F, 900, 914);
    return (
      <Hand F={F} amt={0.8}><Cam k={1.5} cx={480} cy={1150}>
        <Stage F={F} dim={0.8}>
          <Jar x={720} y={GROUND - 40} fill={0.55 + pay * 0.35} />
          <You x={380} y={GROUND - 20} s={1.15} mood={F > 920 ? "sad" : "worried"} look={[12, 4]} blink={blinkAt(F, 10)} sweat={1}
            armR={keys(F, [[846, 160], [896, 160], [904, 80], [922, 30]])} elbowR={-10} armL={F > 922 ? 50 : -10} elbowL={F > 922 ? -60 : 0}
            holdR={F < 900 ? <g transform="scale(0.8)"><Paddle x={0} y={-60} text="$203" k={pop(F, 876, 6)} /></g> : undefined} />
        </Stage>
      </Cam></Hand>
    );
  } },
  // I · close-up: you look at us. "So… when would you have stopped?" Hold
  { from: 940, to: FILM_FRAMES, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 940;
    const toCam = F > 970;
    return (
      <Hand F={F} amt={0.8}><Cam k={2.3} cx={540} cy={1110}>
        <Stage F={F} blur dim={0.7}>
          <You x={540} y={GROUND - 20} s={1.15} mood={toCam ? "worried" : "sad"} look={toCam ? [0, 2] : [10, 6]} headTilt={toCam ? -5 : 0} blink={blinkAt(F, 11)} sweat={0.6} />
        </Stage>
      </Cam></Hand>
    );
  } },
];

export const AuctionFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 14, FILM_FRAMES - 1), f >= 690 && f < 692 ? 1 : 0);
  return (
    <AbsoluteFill style={{ backgroundColor: HALL }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/twenty-auction/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_room_tone" ambVol={0.45} sfx={SFX} />
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
          <filter id="bgblur"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SPOT} stopOpacity="0.4" /><stop offset="1" stopColor={SPOT} stopOpacity="0.05" /></linearGradient>
          <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#05070d" stopOpacity="0" /><stop offset="1" stopColor="#05070d" stopOpacity="0.6" /></radialGradient>
          <linearGradient id="capShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#05070d" stopOpacity="0" /><stop offset="0.4" stopColor="#05070d" stopOpacity="0.45" /><stop offset="1" stopColor="#05070d" stopOpacity="0.55" /></linearGradient>
        </defs>
      </svg>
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

// 9:16 cover: you and the rival with paddles, the professor's $20 in the spotlight
export const AuctionThumb: React.FC = () => {
  const F = 640;
  return (
    <AbsoluteFill style={{ backgroundColor: HALL }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
          <filter id="bgblur"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SPOT} stopOpacity="0.45" /><stop offset="1" stopColor={SPOT} stopOpacity="0.05" /></linearGradient>
          <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#05070d" stopOpacity="0" /><stop offset="1" stopColor="#05070d" stopOpacity="0.6" /></radialGradient>
        </defs>
      </svg>
      <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", inset: 0 }}>
        <Cam k={1.4} cx={540} cy={1250}>
          <Stage F={F}>
            <Prof x={540} y={GROUND - 20} s={1.0} mood="sly" blink={1} armR={165} elbowR={-10} holdR={<Bill x={80} y={-30} s={0.8} r={-8} />} />
            <You x={270} y={GROUND + 60} s={1.15} mood="worried" look={[10, -8]} blink={1} sweat={1} armR={160} elbowR={-10} holdR={<g transform="scale(0.8)"><Paddle x={0} y={-60} text="$203" /></g>} />
            <Rival x={810} y={GROUND + 60} s={1.15} facing={-1} mood="sly" look={[-10, -8]} blink={1} sweat={0.6} armR={160} elbowR={-10} holdR={<g transform="scale(-0.8 0.8)"><Paddle x={0} y={-60} text="$204" /></g>} />
          </Stage>
        </Cam>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <text x={540} y={260} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={104} fill="#fff" stroke={INK} strokeWidth={20} paintOrder="stroke" strokeLinejoin="round">$204 FOR</text>
        <text x={540} y={380} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={104} fill="#8fe08a" stroke={INK} strokeWidth={20} paintOrder="stroke" strokeLinejoin="round">A $20 BILL?</text>
      </svg>
    </AbsoluteFill>
  );
};
