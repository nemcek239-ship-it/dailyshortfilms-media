import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { blinkAt, Captions, CAPTION_FONT, clamp01, eio, eout, Figure, FigureProps, Glint, INK, keys, lerp, pop, ramp, rnd, ShotDef, Shots, Sfx, Soundtrack, VH, VW } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "The $4 Painting" (9:16, 1080x1920). You buy an ugly painting at a flea market for $4, only for its frame. At home a folded
// paper slides out from behind it: an original July 1776 printing of the Declaration of Independence (Dunlap broadside), one of
// about 24 known. Sotheby's sold it for $2.42 million (4 June 1991). Source: Philadelphia Inquirer (Michael E. Ruane, 3 Apr 1991,
// reprinted 31 Aug 2009); NYT, June 1991.
// Key frames: four dollars f29–55 · flea market f59 · ugly painting f111–135 · picture f179 · Just the frame f206–232 ·
// At home f251 · apart f299 · slides out f344 · folded sheet f420–480 · Declaration f503 · first copies f572 · July 1776 f621–682 ·
// twenty-four f711 · At auction f779 · two point four two million f828–885 · Four dollars f915 · two point four million f956–998 ·
// Would you have looked behind the painting f1014–1066.

export const FILM_FRAMES = VOICE_END + 90; // 1156

export const SFX: Sfx[] = [
  [26, "sfx_coin", 0.4], [40, "sfx_coin", 0.3], [96, "sfx_whoosh", 0.2], [200, "sfx_whoosh", 0.2], [214, "sfx_sparkle", 0.3],
  [250, "sfx_whoosh", 0.2], [300, "sfx_latch", 0.35], [344, "sfx_slide", 0.4], [360, "sfx_thud", 0.25],
  [410, "sfx_whoosh", 0.2], [425, "sfx_riffle", 0.35], [490, "sfx_whoosh", 0.2], [503, "sfx_reveal_hit", 0.4], [621, "sfx_sparkle", 0.3],
  [690, "sfx_whoosh", 0.2], [711, "sfx_tick", 0.25], [776, "sfx_whoosh", 0.22], [779, "sfx_crowd", 0.25], [828, "sfx_pop", 0.4],
  [886, "sfx_slam", 0.4], [890, "sfx_cha_ching", 0.35], [910, "sfx_whoosh", 0.2], [915, "sfx_coin", 0.4], [956, "sfx_money", 0.45], [960, "sfx_thud", 0.3],
  [1008, "sfx_whoosh", 0.22], [1046, "sfx_ding", 0.22],
];

// palette: a dusk flea market under one hanging bulb, a dark room under one desk lamp, an auction hall under one spotlight.
const NIGHT = "#121624", WALL = "#1b2033", ROOM = "#1a1a24", ROOM_WALL = "#232331", TABLE = "#4a3628", TABLE_D = "#33251c";
const LAMP = "#ffe2a6", TEAL = "#1fb3a3", MUSTARD = "#c9a227", PLUM = "#8e4fb0";
const GOLD = "#c79a3b", GOLD_D = "#8a6420", PAPER = "#eadcb4", PAPER_D = "#c9b688", MUD = "#5d5a3a", BILL = "#8db58a";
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
const Dust: React.FC<{ F: number; n?: number; color?: string }> = ({ F, n = 36, color = "#fff3d6" }) => (
  <g>{Array.from({ length: n }, (_, i) => {
    const x = (rnd("dx" + i) * VW + Math.sin(F * 0.01 + i) * 40 + VW) % VW, y = (rnd("dy" + i) * VH - F * (0.5 + rnd("ds" + i)) + VH * 4) % VH;
    return <circle key={i} cx={x} cy={y} r={2 + rnd("dr" + i) * 3} fill={color} opacity={0.2 + 0.2 * Math.sin(F * 0.05 + i)} />;
  })}</g>
);

// ---------- props ----------
// the ugly painting in a heavy gold frame. showCanvas=false draws the empty frame; the canvas can slide by (cx, cy)
const Painting: React.FC<{ x: number; y: number; s?: number; r?: number; canvas?: boolean; frame?: boolean; dx?: number; dy?: number; tag?: number }> = ({ x, y, s = 1, r = 0, canvas = true, frame = true, dx = 0, dy = 0, tag = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    {canvas && (
      <g transform={`translate(${dx} ${dy})`}>
        <rect x={-150} y={-115} width={300} height={230} fill={MUD} stroke={INK} strokeWidth={6} />
        {/* a muddy, badly painted country scene: a lumpy hill, a crooked tree, a brown cow-blob, a sick sun */}
        <path d="M -150,40 Q -60,-20 20,30 T 150,10 L 150,115 L -150,115 Z" fill="#6e6a3c" />
        <path d="M -150,80 Q -40,50 60,85 T 150,70 L 150,115 L -150,115 Z" fill="#4c4a2c" />
        <circle cx={90} cy={-60} r={26} fill="#a89a5a" opacity={0.8} />
        <path d="M -80,40 L -76,-30" stroke="#3a2c1c" strokeWidth={10} strokeLinecap="round" />
        <ellipse cx={-80} cy={-46} rx={38} ry={30} fill="#47502e" />
        <ellipse cx={10} cy={62} rx={32} ry={16} fill="#6b4c32" />
        <path d="M -14,72 l 0,14 M 30,72 l 0,14" stroke="#3a2c1c" strokeWidth={5} />
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M ${-140 + i * 60},${-100 + (i % 2) * 20} q 20,8 40,0`} stroke="#7a7448" strokeWidth={5} fill="none" opacity={0.6} />)}
      </g>
    )}
    {frame && (
      <g>
        <path d="M -190,-155 L 190,-155 L 190,155 L -190,155 Z M -150,-115 L -150,115 L 150,115 L 150,-115 Z" fill={GOLD} fillRule="evenodd" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <path d="M -175,-140 L 175,-140 L 175,140 L -175,140 Z" fill="none" stroke={GOLD_D} strokeWidth={5} />
        {[[-190, -155], [190, -155], [190, 155], [-190, 155]].map(([cx, cy], i) => <circle key={i} cx={cx * 0.95} cy={cy * 0.93} r={14} fill="#e0b85a" stroke={INK} strokeWidth={5} />)}
      </g>
    )}
    {tag > 0 && (
      <g transform={`translate(150 150) rotate(${12 + Math.sin(tag * 6) * 2}) scale(${tag})`}>
        <path d="M 0,0 L 0,30" stroke="#ddd" strokeWidth={3} />
        <rect x={-48} y={30} width={96} height={58} rx={8} fill="#f4efe2" stroke={INK} strokeWidth={5} />
        <circle cx={0} cy={40} r={5} fill={INK} />
        <text x={0} y={80} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={34} fill="#b8322a">$4</text>
      </g>
    )}
  </g>
);
// the folded / unfolded broadside. open: 0 = folded small packet, 1 = full sheet. text: heading only when open
const Broadside: React.FC<{ x: number; y: number; s?: number; r?: number; open?: number; glow?: number; date?: number }> = ({ x, y, s = 1, r = 0, open = 1, glow = 0, date = 0 }) => {
  const w = lerp(120, 360, open), h = lerp(90, 460, open);
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      {glow > 0 && <ellipse cx={0} cy={0} rx={w * 0.9} ry={h * 0.75} fill={LAMP} opacity={0.35 * glow} filter="url(#soft)" />}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={PAPER} stroke={INK} strokeWidth={6} />
      {open < 0.95 && <path d={`M ${-w / 2},0 L ${w / 2},0 M 0,${-h / 2} L 0,${h / 2}`} stroke={PAPER_D} strokeWidth={4} />}
      {open > 0.95 && (
        <g opacity={ramp(open, 0.95, 1)}>
          <path d={`M ${-w / 2 + 6},${-h / 6} L ${w / 2 - 6},${-h / 6} M 0,${-h / 2 + 6} L 0,${h / 2 - 6}`} stroke={PAPER_D} strokeWidth={3} opacity={0.6} />
          <text x={0} y={-h / 2 + 46} textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontWeight={700} fontSize={22} fill="#2a2118">IN CONGRESS, <tspan fill={date > 0 ? mixRed(date) : "#2a2118"}>JULY 4, 1776.</tspan></text>
          <text x={0} y={-h / 2 + 104} textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontWeight={700} fontSize={44} fill="#2a2118">A DECLARATION</text>
          {Array.from({ length: 13 }, (_, i) => (
            <g key={i}>
              <path d={`M ${-w / 2 + 26},${-h / 2 + 150 + i * 22} L ${-6},${-h / 2 + 150 + i * 22}`} stroke="#6b5a40" strokeWidth={5} opacity={0.55} strokeDasharray={`${18 + (i % 3) * 6} 6`} />
              <path d={`M ${8},${-h / 2 + 150 + i * 22} L ${w / 2 - 26},${-h / 2 + 150 + i * 22}`} stroke="#6b5a40" strokeWidth={5} opacity={0.55} strokeDasharray={`${22 - (i % 4) * 3} 6`} />
            </g>
          ))}
        </g>
      )}
    </g>
  );
};
const mixRed = (t: number) => (t > 0.5 ? "#9a2a1e" : "#2a2118");
const Coin: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r={16} fill="#d9c27a" stroke={INK} strokeWidth={4} />
    <circle r={8} fill="none" stroke="#a88f44" strokeWidth={3} />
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
const Bulb: React.FC<{ x: number; y: number; on?: number }> = ({ x, y, on = 1 }) => (
  <g>
    <path d={`M ${x},-300 L ${x},${y - 24}`} stroke={INK} strokeWidth={5} />
    <path d={`M ${x - 40},${y} L ${x - 22},${y - 26} L ${x + 22},${y - 26} L ${x + 40},${y} Z`} fill="#3a3f52" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    <circle cx={x} cy={y + 8} r={14} fill={LAMP} opacity={on} />
  </g>
);

// ---------- sets ----------
// flea market at dusk: a striped awning, a junk table, one hanging bulb over the stall
const Market: React.FC<{ F: number; blur?: boolean; children?: React.ReactNode }> = ({ F, blur, children }) => (
  <g>
    <g filter={blur ? "url(#bgblur)" : undefined}>
      <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={NIGHT} />
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={-600 + i * 300} y={500 + rnd("st" + i) * 200} width={220} height={900} fill="#171c2c" stroke="#0f1220" strokeWidth={6} />)}
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={-400 + i * 150} cy={430 + Math.sin(i) * 20} r={6} fill={LAMP} opacity={0.18 + 0.1 * Math.sin(F * 0.07 + i)} />)}
      {/* awning */}
      <path d="M 40,560 L 1040,560 L 1080,700 L 0,700 Z" fill="#5a3a3a" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M ${40 + i * 180},560 L ${90 + i * 180},560 L ${120 + i * 180},700 L ${60 + i * 180},700 Z`} fill="#6e5450" opacity={0.7} />)}
      <path d="M 60,700 L 60,1460 M 1020,700 L 1020,1460" stroke={INK} strokeWidth={14} />
      <rect x={-800} y={GROUND - 20} width={VW + 1600} height={VH} fill="#0e111b" />
      <ellipse cx={540} cy={GROUND - 10} rx={420} ry={50} fill={LAMP} opacity={0.12} />
    </g>
    <path d={`M 470,740 L 610,740 L 960,${GROUND - 10} L 120,${GROUND - 10} Z`} fill="url(#cone)" style={{ mixBlendMode: "screen" }} />
    <Bulb x={540} y={720} />
    {children}
    <Dust F={F} />
  </g>
);
const JunkTable: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    {/* junk: a lamp, a vase, a box, a stack of plates */}
    <path d="M -300,-8 L -300,-110 M -340,-110 L -260,-110 L -280,-170 L -320,-170 Z" fill="#6a6e80" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M -200,-8 Q -240,-70 -200,-120 L -170,-120 Q -130,-70 -170,-8 Z" fill="#5a7a8a" stroke={INK} strokeWidth={6} />
    <rect x={150} y={-90} width={140} height={82} fill="#7a6a50" stroke={INK} strokeWidth={6} />
    {[0, 1, 2].map((i) => <ellipse key={i} cx={-60} cy={-14 - i * 12} rx={60} ry={12} fill="#c8c4b8" stroke={INK} strokeWidth={4} />)}
    <rect x={-380} y={-8} width={760} height={40} rx={6} fill={TABLE} stroke={INK} strokeWidth={7} />
    <rect x={-360} y={32} width={720} height={200} fill={TABLE_D} stroke={INK} strokeWidth={6} />
  </g>
);
// a dark room with a desk lamp; the table top at y=1320
const DESK_Y = 1320;
const Room: React.FC<{ F: number; blur?: boolean; dim?: number; children?: React.ReactNode }> = ({ F, blur, dim = 1, children }) => (
  <g>
    <g filter={blur ? "url(#bgblur)" : undefined}>
      <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={ROOM} />
      <rect x={-800} y={-200} width={VW + 1600} height={DESK_Y + 200} fill={ROOM_WALL} />
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={-700 + i * 230} y={-200} width={10} height={DESK_Y + 200} fill="#1e1e2a" />)}
      <rect x={680} y={360} width={260} height={340} fill="#161824" stroke={INK} strokeWidth={8} />
      <path d="M 810,360 L 810,700 M 680,530 L 940,530" stroke={INK} strokeWidth={6} />
      <circle cx={760} cy={430} r={22} fill="#dfe6ff" opacity={0.35} />
    </g>
    <rect x={-800} y={DESK_Y} width={VW + 1600} height={46} fill={TABLE} stroke={INK} strokeWidth={7} />
    <rect x={-800} y={DESK_Y + 46} width={VW + 1600} height={VH} fill={TABLE_D} />
    {/* desk lamp on the left */}
    <g>
      <rect x={60} y={DESK_Y - 22} width={140} height={22} rx={6} fill="#3a3f52" stroke={INK} strokeWidth={6} />
      <path d="M 130,1298 L 180,1060 L 300,980" stroke={INK} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 260,940 L 380,960 L 350,1040 L 250,1010 Z" fill="#3a3f52" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    </g>
    <path d={`M 300,1010 L 360,1040 L 1100,${DESK_Y} L 140,${DESK_Y} Z`} fill="url(#cone)" opacity={dim} style={{ mixBlendMode: "screen" }} />
    <ellipse cx={560} cy={DESK_Y + 10} rx={420} ry={40} fill={LAMP} opacity={0.16 * dim} />
    {children}
    <Dust F={F} n={22} />
  </g>
);
// auction hall: a podium, an easel with the document, a price board, one spotlight
const Auction: React.FC<{ F: number; blur?: boolean; children?: React.ReactNode }> = ({ F, blur, children }) => (
  <g>
    <g filter={blur ? "url(#bgblur)" : undefined}>
      <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill="#141320" />
      <rect x={-800} y={-200} width={VW + 1600} height={GROUND + 200} fill="#2a1f2c" />
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M ${-600 + i * 260},-200 L ${-600 + i * 260},${GROUND}`} stroke="#22182a" strokeWidth={30} />)}
      <rect x={-800} y={GROUND - 30} width={VW + 1600} height={VH} fill="#120e18" />
    </g>
    <path d={`M 560,-300 L 700,-300 L 900,${GROUND - 30} L 340,${GROUND - 30} Z`} fill="url(#cone)" style={{ mixBlendMode: "screen" }} />
    {children}
    <Dust F={F} n={26} />
  </g>
);
const Podium: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M -110,-280 L 110,-280 L 95,0 L -95,0 Z" fill="#4a3a30" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <rect x={-130} y={-310} width={260} height={40} rx={8} fill="#5a4838" stroke={INK} strokeWidth={7} />
  </g>
);
const Easel: React.FC<{ x: number; y: number; children?: React.ReactNode }> = ({ x, y, children }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M -120,0 L -20,-520 M 120,0 L 20,-520 M 0,-520 L 0,0" stroke="#6b4c32" strokeWidth={16} strokeLinecap="round" />
    <rect x={-170} y={-230} width={340} height={20} fill="#6b4c32" stroke={INK} strokeWidth={5} />
    {children}
  </g>
);
const Paddle: React.FC<{ x: number; y: number; s?: number; r?: number; k?: number }> = ({ x, y, s = 1, r = 0, k = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s * k})`} opacity={clamp01(k * 2)}>
    <rect x={-8} y={0} width={16} height={130} rx={6} fill="#7a5a3c" stroke={INK} strokeWidth={5} />
    <circle cx={0} cy={-46} r={66} fill="#fbfbf8" stroke={INK} strokeWidth={7} />
  </g>
);
const Head: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = "#56627e" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -34,60 Q -34,10 0,8 Q 34,10 34,60 Z" fill={c} stroke={INK} strokeWidth={4} />
    <circle cx={0} cy={-18} r={28} fill="#d6d9e2" stroke={INK} strokeWidth={4} />
  </g>
);

// ---------- cast ----------
type P = Partial<FigureProps> & { x: number; y: number };
const You: React.FC<P> = (p) => <Figure coat={TEAL} hair="tuft" {...p} />;
const Seller: React.FC<P> = (p) => <Figure coat={MUSTARD} hair="bun" hairColor="#5a5048" scarf="#7a4030" {...p} />;
const Auctioneer: React.FC<P> = (p) => <Figure coat={PLUM} hair="none" glasses {...p} />;

// ---------- shots ----------
const SHOTS: ShotDef[] = [
  // A · flea market: you hand the seller four coins for the ugly painting with its $4 tag
  { from: 0, to: 96, z0: 1.0, z1: 1.07, fx: 540, fy: 1100, render: (f) => {
    const F = f;
    const give = eio(ramp(F, 20, 40));
    return (
      <Hand F={F}><Cam k={1.12} cx={540} cy={1130}>
        <Market F={F}>
          <Seller x={790} y={GROUND - 30} s={1.0} facing={-1} mood="sly" look={[-10, 2]} blink={blinkAt(F, 1)} armR={lerp(20, 70, give)} elbowR={-20} />
          <JunkTable x={560} y={GROUND - 240} />
          <Painting x={560} y={GROUND - 420} s={0.62} r={-4} tag={pop(F, 8, 10)} />
          <You x={250} y={GROUND} s={1.12} mood="neutral" look={[10, 0]} blink={blinkAt(F, 2)} armR={lerp(15, 75, give)} elbowR={-15}
            holdR={F < 44 ? <g>{[0, 1, 2, 3].map((i) => <Coin key={i} x={6 + i * 8} y={-6 - i * 4} s={0.8} />)}</g> : undefined} />
          {F >= 44 && [0, 1, 2, 3].map((i) => <Coin key={i} x={470 + i * 22} y={GROUND - 255} s={0.9} />)}
        </Market>
      </Cam></Hand>
    );
  } },
  // B · medium: you hold up the painting — ugly. You wrinkle your face ("You don't even want the picture")
  { from: 96, to: 202, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 96;
    return (
      <Hand F={F}><Cam k={1.35} cx={540} cy={1060}>
        <Market F={F} blur>
          <You x={300} y={GROUND} s={1.15} mood={F > 150 ? "worried" : "neutral"} look={[14, -4]} blink={blinkAt(F, 3)} headTilt={F > 160 ? -6 : 0} armR={70} elbowR={-30} armL={40} elbowL={-30} />
          <Painting x={640} y={1040 + Math.sin(F * 0.08) * 4} s={0.95} r={3} tag={1} />
        </Market>
      </Cam></Hand>
    );
  } },
  // C · close: the gold frame glints ("Just the frame.") and you grin
  { from: 202, to: 250, z0: 1.0, z1: 1.1, fx: 620, fy: 1000, render: (f) => {
    const F = f + 202;
    return (
      <Hand F={F} amt={0.8}><Cam k={1.9} cx={560} cy={1000}>
        <Market F={F} blur>
          <You x={330} y={GROUND} s={1.15} mood="happy" look={[14, -2]} blink={blinkAt(F, 4)} armR={70} elbowR={-30} />
          <Painting x={640} y={1030} s={0.95} r={3} />
          <Glint x={470} y={890} t={ramp(F, 208, 226)} r={46} />
          <Glint x={800} y={1170} t={ramp(F, 216, 236)} r={34} />
        </Market>
      </Cam></Hand>
    );
  } },
  // D · at home under the desk lamp: you pull the canvas out of the frame… a folded paper slides out from behind it
  { from: 250, to: 410, z0: 1.0, z1: 1.08, fx: 540, fy: 1150, render: (f) => {
    const F = f + 250;
    const pull = eio(ramp(F, 292, 330));
    const slide = eout(ramp(F, 340, 362));
    return (
      <Hand F={F}><Shake F={F} at={[360]} amp={12}><Cam k={1.2} cx={560} cy={1120}>
        <Room F={F}>
          <You x={250} y={GROUND + 60} s={1.15} mood={F > 345 ? "surprised" : "neutral"} look={F > 345 ? [16, 10] : [14, 0]} blink={blinkAt(F, 5)} armR={lerp(60, 40, pull)} elbowR={-30} />
          {/* the empty frame stays flat on the desk; the canvas lifts up and away */}
          <g transform={`translate(640 ${DESK_Y - 30})`}>
            <Painting x={0} y={0} s={0.7} r={0} canvas={false} />
            <Broadside x={lerp(0, 40, slide)} y={lerp(0, 0, slide)} open={0} s={lerp(0.6, 0.9, slide)} r={lerp(0, 14, slide)} glow={F > 350 ? 0.5 : 0} />
            <Painting x={lerp(0, -110, pull)} y={lerp(0, -260, pull)} s={0.7} r={lerp(0, -14, pull)} frame={false} />
          </g>
        </Room>
      </Cam></Shake></Hand>
    );
  } },
  // E · insert: the folded old sheet on the desk; your hands unfold it
  { from: 410, to: 492, z0: 1.0, z1: 1.1, fx: 540, fy: 1100, render: (f) => {
    const F = f + 410;
    const open = eio(ramp(F, 425, 470));
    return (
      <Hand F={F} amt={0.7}><Cam k={1.0} cx={540} cy={960}>
        <Room F={F} blur>
          <Broadside x={560} y={1080} s={lerp(1.5, 1.25, open)} r={lerp(8, 0, open)} open={open} glow={0.4} />
          <Glint x={560} y={760} t={ramp(F, 470, 488)} r={40} />
        </Room>
      </Cam></Hand>
    );
  } },
  // F · you hold the sheet up in the lamp light: "It's the Declaration of Independence…"
  { from: 492, to: 562, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 492;
    return (
      <Hand F={F}><Shake F={F} at={[503]} amp={16}><Cam k={1.3} cx={540} cy={1040}>
        <Room F={F}>
          <You x={290} y={GROUND + 80} s={1.15} mood="surprised" look={[16, -2]} blink={blinkAt(F, 6)} sweat={ramp(F, 520, 545)} armR={70} elbowR={-40} armL={60} elbowL={-40} />
          <Broadside x={640} y={960} s={0.95} r={4} open={1} glow={0.9} />
        </Room>
      </Cam></Shake></Hand>
    );
  } },
  // G · insert on the heading: "printed in July 1776" — the date warms to red ink on "July"
  { from: 562, to: 692, z0: 1.0, z1: 1.12, fx: 540, fy: 760, render: (f) => {
    const F = f + 562;
    return (
      <Hand F={F} amt={0.6}><Cam k={1.0} cx={540} cy={960}>
        <Room F={F} blur dim={0.8}>
          <Broadside x={540} y={1060} s={2.2} r={0} open={1} glow={0.7} date={ramp(F, 619, 626)} />
          <Glint x={700} y={620} t={ramp(F, 622, 645)} r={50} />
        </Room>
      </Cam></Hand>
    );
  } },
  // H · "Only about twenty-four are known to exist": 24 small sheets light up one by one in a dark wall of glass cases
  { from: 692, to: 776, z0: 1.0, z1: 1.06, fx: 540, fy: 900, render: (f) => {
    const F = f + 692;
    return (
      <Hand F={F} amt={0.7}><Cam k={1.0}>
        <rect x={-200} y={-200} width={VW + 400} height={VH + 400} fill="#10121c" />
        {Array.from({ length: 24 }, (_, i) => {
          const c = i % 4, r = Math.floor(i / 4), on = ramp(F, 700 + i * 2.2, 706 + i * 2.2);
          const x = 160 + c * 253, y = 380 + r * 160;
          return (
            <g key={i}>
              <rect x={x - 100} y={y - 70} width={200} height={140} rx={6} fill="#1a1e2c" stroke={INK} strokeWidth={6} />
              <ellipse cx={x} cy={y} rx={90} ry={60} fill={LAMP} opacity={0.18 * on} filter="url(#soft)" />
              <g opacity={0.25 + 0.75 * on}><Broadside x={x} y={y} s={0.22} open={1} /></g>
              <path d={`M ${x - 92},${y - 62} l 40,0`} stroke="#ffffff" strokeWidth={4} opacity={0.15} />
            </g>
          );
        })}
      </Cam></Hand>
    );
  } },
  // I · the auction: the sheet on an easel in the spotlight, paddles go up; the price board flips; the gavel slams
  { from: 776, to: 910, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 776;
    const gavel = keys(F, [[860, 0], [876, -50], [886, 20], [892, 0]]);
    const up = (i: number) => eout(ramp(F, 790 + i * 6, 798 + i * 6)) * (F < 886 ? 1 : 1 - ramp(F, 890, 900));
    return (
      <Hand F={F}><Shake F={F} at={[886]} amp={18}><Cam k={1.1} cx={540} cy={1060}>
        <Auction F={F}>
          <g transform="translate(540 380)">
            <rect x={-300} y={-80} width={600} height={140} rx={10} fill="#1a1420" stroke={GOLD_D} strokeWidth={8} />
            <text x={0} y={30} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={86} fill={F >= 828 ? "#ffe2a6" : "#6a6070"} transform={`scale(${F >= 828 ? lerp(1.15, 1, eout(ramp(F, 828, 840))) : 1})`}>
              {F >= 828 ? "$2,420,000" : "$800,000"}
            </text>
          </g>
          <Easel x={600} y={GROUND - 30}><Broadside x={0} y={-370} s={0.62} open={1} glow={0.6} /></Easel>
          <Auctioneer x={250} y={GROUND - 60} s={0.95} mood={F > 880 ? "happy" : "sly"} look={[10, 0]} blink={blinkAt(F, 7)}
            armR={lerp(60, 120, ramp(F, 850, 860)) + gavel} elbowR={-30}
            holdR={<g transform="rotate(-30)"><rect x={-6} y={-70} width={12} height={70} fill="#6b4c32" stroke={INK} strokeWidth={4} /><rect x={-34} y={-96} width={68} height={34} rx={8} fill="#7a5a3c" stroke={INK} strokeWidth={5} /></g>} />
          <Podium x={250} y={GROUND - 30} />
          {/* bidders' heads and paddles along the bottom */}
          {[120, 330, 560, 790, 980].map((x, i) => (
            <g key={i}>
              {up(i) > 0 && <Paddle x={x + 40} y={1400 - up(i) * 90} s={0.7} k={up(i)} r={(i % 2 ? 1 : -1) * 6} />}
              <Head x={x} y={1450} s={1.2} c={["#56627e", "#5e4e6a", "#4e6a62", "#6a5a4e", "#56627e"][i]} />
            </g>
          ))}
        </Auction>
      </Cam></Shake></Hand>
    );
  } },
  // J · the payoff: four coins on your left palm… then a tower of cash drops beside you
  { from: 910, to: 1008, z0: 1.0, z1: 1.07, fx: 540, fy: 1100, render: (f) => {
    const F = f + 910;
    const drop = eout(ramp(F, 952, 964));
    const n = lerp(0, 34, eio(ramp(F, 956, 1000)));
    return (
      <Hand F={F}><Shake F={F} at={[962]} amp={20}><Cam k={1.15} cx={540} cy={1130}>
        <Room F={F}>
          <You x={300} y={GROUND + 60} s={1.15} mood={F > 962 ? "surprised" : "neutral"} look={F > 962 ? [16, -8] : [12, 8]} blink={blinkAt(F, 8)} armR={70} elbowR={-50}
            holdR={<g>{[0, 1, 2, 3].map((i) => <Coin key={i} x={10 + (i % 2) * 22} y={-14 - Math.floor(i / 2) * 18} s={pop(F, 915 + i * 4, 6)} />)}</g>} />
          <g transform={`translate(0 ${(1 - drop) * -900})`}><CashStack x={760} y={DESK_Y - 20} n={n} s={1.0} /><CashStack x={900} y={DESK_Y - 20} n={n * 0.8} s={0.9} /></g>
        </Room>
      </Cam></Shake></Hand>
    );
  } },
  // K · close-up: you, holding another ugly painting, peek behind it… and look at us
  { from: 1008, to: FILM_FRAMES, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 1008;
    const peek = keys(F, [[1020, 0], [1032, 1], [1052, 1], [1064, 0]]);
    return (
      <Hand F={F} amt={0.8}><Cam k={1.7} cx={560} cy={1040}>
        <Market F={F} blur>
          <You x={420} y={GROUND} s={1.15} mood={peek > 0.5 ? "sly" : "neutral"} look={peek > 0.5 ? [16, 4] : [0, 2]} headTilt={peek * 8} blink={blinkAt(F, 9)} armR={70} elbowR={-30} />
          <Painting x={720} y={1060} s={0.62} r={lerp(3, 22, peek)} tag={1} />
        </Market>
      </Cam></Hand>
    );
  } },
];

const Defs: React.FC = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
      <filter id="bgblur"><feGaussianBlur stdDeviation="6" /></filter>
      <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={LAMP} stopOpacity="0.4" /><stop offset="1" stopColor={LAMP} stopOpacity="0.05" /></linearGradient>
      <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#05070d" stopOpacity="0" /><stop offset="1" stopColor="#05070d" stopOpacity="0.6" /></radialGradient>
      <linearGradient id="capShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#05070d" stopOpacity="0" /><stop offset="0.4" stopColor="#05070d" stopOpacity="0.45" /><stop offset="1" stopColor="#05070d" stopOpacity="0.55" /></linearGradient>
    </defs>
  </svg>
);

export const FleaFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 16, FILM_FRAMES - 1), f >= 490 && f < 492 ? 1 : 0);
  return (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/flea-frame/narration.wav")} voiceEnd={VOICE_END} music="music_curious" musicLen={FILM_FRAMES} amb="amb_room_tone" ambVol={0.45} sfx={SFX} />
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

// 9:16 cover: you hold the ugly $4 painting; the glowing document peeks out from behind it
export const FleaThumb: React.FC = () => {
  const F = 120;
  return (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <Defs />
      <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", inset: 0 }}>
        <Cam k={1.3} cx={540} cy={1120}>
          <Market F={F}>
            <You x={290} y={GROUND} s={1.15} mood="surprised" look={[16, -2]} blink={1} armR={70} elbowR={-30} />
            <Broadside x={760} y={980} s={0.75} r={14} open={1} glow={1} />
            <Painting x={620} y={1060} s={0.85} r={-6} tag={1} />
          </Market>
        </Cam>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <text x={540} y={270} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={110} fill="#fff" stroke={INK} strokeWidth={20} paintOrder="stroke" strokeLinejoin="round">$4 PAINTING…</text>
        <text x={540} y={400} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={110} fill="#8fe08a" stroke={INK} strokeWidth={20} paintOrder="stroke" strokeLinejoin="round">$2.4 MILLION</text>
      </svg>
    </AbsoluteFill>
  );
};
