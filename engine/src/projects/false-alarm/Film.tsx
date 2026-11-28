import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { blinkAt, Captions, CAPTION_FONT, clamp01, eio, eout, Figure, FigureProps, Glint, INK, keys, lerp, mix, pop, ramp, rnd, ShotDef, Shots, Sfx, Soundtrack, VH, VW } from "./kit";
import { CHUNKS, VOICE_END, WORDS } from "./words";

// "The False Alarm" (9:16, 1080x1920). True story with a twist: 26 Sept 1983, a Soviet early-warning bunker. The satellite system
// reports one US missile launch, then more, five in all. The duty officer (you, teal) reasons a real first strike would not be
// five missiles, reports a false alarm and waits. Nothing hits: the satellite had mistaken sunlight glinting off high clouds for launches.
// The officer was Stanislav Petrov (named in narration only; the figure is our generic teal hero, no likeness).
// Facts acted out: the wall screen draws one, then five launch arcs; "why only five?" = a ghost of hundreds of arcs flashes and fades;
// "fires back" = silo hatches sliding open; "sunlight on the clouds" = a space shot where the sun glints off clouds under the satellite.
// Key frames: 1983 f24 · midnight f81 · Watch the sky f145–170 · alarm f244 · One American missile f289–322 · launched f332 ·
// another f370 · another f401 · Five f428 · report it f497 · fires back f551–565 · something feels wrong f596–617 · Why start a war f649–666 ·
// only five f696–703 · false alarm f763–773 · wait f808 · Nothing hits f836–849 · satellite f878 · fooled f900 · sunlight f927 · clouds f948 ·
// That officer f982 · Petrov f1029 · trusted the machine f1076–1091.

export const FILM_FRAMES = VOICE_END + 78; // 1183

export const SFX: Sfx[] = [
  [8, "sfx_flicker", 0.18], [140, "sfx_whoosh", 0.2], [160, "sfx_tick", 0.25],
  [223, "sfx_alarm", 0.4], [244, "sfx_slam", 0.3], [287, "sfx_whoosh", 0.2], [297, "sfx_timer", 0.25], [332, "sfx_reveal_hit", 0.35],
  [365, "sfx_pop", 0.35], [396, "sfx_pop", 0.35], [424, "sfx_pop", 0.35], [429, "sfx_thud", 0.4],
  [457, "sfx_whoosh", 0.2], [497, "sfx_tag", 0.3], [527, "sfx_whoosh", 0.2], [534, "sfx_latch", 0.35], [565, "sfx_slam", 0.35],
  [587, "sfx_gulp", 0.3], [656, "sfx_crowd", 0.12], [703, "sfx_thud", 0.3],
  [736, "sfx_grab", 0.35], [797, "sfx_tick", 0.3], [812, "sfx_tick", 0.3], [827, "sfx_tick", 0.3],
  [872, "sfx_whoosh", 0.22], [927, "sfx_sparkle", 0.35], [948, "sfx_sparkle", 0.25],
  [977, "sfx_whoosh", 0.2], [1052, "sfx_whoosh", 0.18], [1095, "sfx_ding", 0.22],
];

// palette: a dark concrete bunker lit by ONE source, the big wall screen (cold blue; red during the alarm). You = teal.
const ROOM = "#10141d", WALL = "#171c27", PANEL = "#1d2330", DESK = "#2a2f3a", DESK_T = "#363c48";
const SCR = "#0b2233", SCR_LINE = "#2f7f9a", RED = "#ff3b30", TEAL = "#1fb3a3", OLIVE = "#6b7a4a";
const GROUND = 1500, DESK_Y = 1250;
const SX = 90, SY = 250, SW = 900, SH = 640; // wall screen rect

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
// alarm pulse 0..1 (a red flash every ~20 frames) while the alarm is on
const alarmAt = (F: number, on: number, off = 99999, period = 20) => (F < on || F > off ? 0 : 0.5 + 0.5 * Math.cos(((F - on) / period) * Math.PI * 2));
const Dust: React.FC<{ F: number; n?: number; color?: string }> = ({ F, n = 30, color = "#cfe8ff" }) => (
  <g>{Array.from({ length: n }, (_, i) => {
    const x = (rnd("dx" + i) * VW + Math.sin(F * 0.01 + i) * 40 + VW) % VW, y = (rnd("dy" + i) * VH - F * (0.4 + rnd("ds" + i) * 0.6) + VH * 4) % VH;
    return <circle key={i} cx={x} cy={y} r={2 + rnd("dr" + i) * 2.5} fill={color} opacity={0.15 + 0.2 * Math.sin(F * 0.05 + i)} />;
  })}</g>
);

// ---------- the wall screen ----------
// arcs: launch tracks from the left continent over the curve of the Earth. n = how many are drawn, t0 = their start frames.
const ARC = (i: number) => {
  const x0 = 130 + i * 38, y0 = 470 - Math.abs(i - 2) * 6;
  return { x0, y0, cx: 380 + i * 30, cy: 40 + i * 14, x1: 690 + i * 22, y1: 380 + i * 8 };
};
const bez = (a: { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number }, t: number) => ({
  x: (1 - t) * (1 - t) * a.x0 + 2 * (1 - t) * t * a.cx + t * t * a.x1,
  y: (1 - t) * (1 - t) * a.y0 + 2 * (1 - t) * t * a.cy + t * t * a.y1,
});
const Screen: React.FC<{ F: number; starts?: number[]; alarm?: number; ghost?: number; label?: number; sat?: boolean; blur?: boolean }> = ({ F, starts = [], alarm = 0, ghost = 0, label = 0, sat, blur }) => {
  const tint = mix(SCR, "#3a0f12", alarm * 0.7);
  return (
    <g transform={`translate(${SX} ${SY})`} filter={blur ? "url(#bgblur)" : undefined}>
      <rect x={-24} y={-24} width={SW + 48} height={SH + 48} rx={18} fill="#2b313d" stroke={INK} strokeWidth={8} />
      <rect x={0} y={0} width={SW} height={SH} rx={8} fill={tint} />
      <clipPath id="scrclip"><rect x={0} y={0} width={SW} height={SH} rx={8} /></clipPath>
      <g clipPath="url(#scrclip)">
        {Array.from({ length: 10 }, (_, i) => <path key={"g" + i} d={`M ${i * 100},0 L ${i * 100},${SH}`} stroke={SCR_LINE} strokeWidth={2} opacity={0.25} />)}
        {Array.from({ length: 7 }, (_, i) => <path key={"h" + i} d={`M 0,${i * 100} L ${SW},${i * 100}`} stroke={SCR_LINE} strokeWidth={2} opacity={0.25} />)}
        {/* the curve of the Earth and two continents */}
        <circle cx={450} cy={1500} r={1060} fill="#0f3346" stroke="#57b6d6" strokeWidth={5} opacity={0.95} />
        <path d="M 60,520 Q 120,452 230,456 Q 310,462 330,500 Q 300,540 240,560 Q 150,600 60,600 Z" fill="#1f5a6e" stroke="#7fd3ee" strokeWidth={4} />
        <path d="M 600,470 Q 700,430 830,440 Q 900,450 900,520 L 900,600 Q 760,610 640,560 Q 590,520 600,470 Z" fill="#1f5a6e" stroke="#7fd3ee" strokeWidth={4} />
        {/* the satellite's orbit */}
        {sat && <g>
          <ellipse cx={450} cy={200} rx={420} ry={90} fill="none" stroke="#7fd3ee" strokeWidth={3} strokeDasharray="14 14" opacity={0.6} />
          {(() => { const a = F * 0.035; const x = 450 + Math.cos(a) * 420, y = 200 + Math.sin(a) * 90; return <g><circle cx={x} cy={y} r={14} fill="#dff6ff" /><circle cx={x} cy={y} r={30} fill="#dff6ff" opacity={0.25} /></g>; })()}
        </g>}
        {/* radar sweep */}
        <g transform={`rotate(${(F * 2.4) % 360} 450 520)`} opacity={0.35}><path d="M 450,520 L 450,-200 A 720,720 0 0 1 760,-130 Z" fill="url(#sweep)" /></g>
        {/* ghost of a real first strike: hundreds of tracks */}
        {ghost > 0.01 && Array.from({ length: 90 }, (_, i) => {
          const x0 = 70 + rnd("gx" + i) * 260, y0 = 470 + rnd("gy" + i) * 90, x1 = 610 + rnd("gx1" + i) * 280, y1 = 440 + rnd("gy1" + i) * 120;
          const cx = (x0 + x1) / 2 + (rnd("gc" + i) - 0.5) * 120, cy = 20 + rnd("gcy" + i) * 160;
          return <path key={"gh" + i} d={`M ${x0},${y0} Q ${cx},${cy} ${x1},${y1}`} fill="none" stroke="#ff8a80" strokeWidth={3} opacity={ghost * 0.5} />;
        })}
        {/* the five tracks */}
        {starts.map((t0, i) => {
          const t = eio(ramp(F, t0, t0 + 26));
          if (t <= 0) return null;
          const a = ARC(i), p = bez(a, t * 0.86 + 0.0001);
          return (
            <g key={"a" + i}>
              <path d={`M ${a.x0},${a.y0} Q ${a.cx},${a.cy} ${a.x1},${a.y1}`} fill="none" stroke={RED} strokeWidth={7} strokeLinecap="round" pathLength={1} strokeDasharray={`${t * 0.86} 1`} />
              <circle cx={a.x0} cy={a.y0} r={12} fill={RED} />
              <circle cx={p.x} cy={p.y} r={14} fill="#ffd2cc" /><circle cx={p.x} cy={p.y} r={30 + 6 * Math.sin(F * 0.5)} fill={RED} opacity={0.3} />
            </g>
          );
        })}
        {/* the screen's own warning plate: the only text on it */}
        {label > 0.01 && <g opacity={label * (0.6 + 0.4 * alarmAt(F, 0, 99999, 16))} transform={`translate(450 92) scale(${0.8 + 0.2 * label})`}>
          <rect x={-190} y={-52} width={380} height={104} rx={10} fill={RED} stroke="#ffd2cc" strokeWidth={5} />
          <text x={0} y={22} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={66} fill="#fff">LAUNCH</text>
        </g>}
      </g>
      <rect x={0} y={0} width={SW} height={SH} rx={8} fill="url(#scrshine)" />
    </g>
  );
};

// ---------- sets ----------
// the bunker: concrete wall, the wall screen, a long console desk in front; light = the screen (+ red beacon in the alarm)
const Bunker: React.FC<{ F: number; alarm?: number; blur?: boolean; screen?: React.ReactNode; desk?: React.ReactNode; children?: React.ReactNode }> = ({ F, alarm = 0, blur, screen, desk, children }) => {
  const glow = mix("#4fb6e0", RED, clamp01(alarm * 1.2));
  return (
    <g>
      <g filter={blur ? "url(#bgblur)" : undefined}>
        <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={ROOM} />
        <rect x={-800} y={-200} width={VW + 1600} height={GROUND + 200} fill={WALL} />
        {Array.from({ length: 14 }, (_, i) => <rect key={i} x={-800 + i * 200} y={-200} width={8} height={GROUND + 200} fill="#131722" />)}
        {Array.from({ length: 9 }, (_, i) => <rect key={"r" + i} x={-800} y={-200 + i * 220} width={VW + 1600} height={6} fill="#131722" />)}
        {/* side racks with blinking lamps */}
        {[-260, 1040].map((x, k) => (
          <g key={k}>
            <rect x={x} y={700} width={300} height={GROUND - 700} fill={PANEL} stroke={INK} strokeWidth={7} />
            {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={x + 60 + (i % 4) * 60} cy={780 + Math.floor(i / 4) * 70} r={10} fill={rnd(`l${k}${i}${Math.floor(F / 12)}`) > 0.5 ? "#7cf0c8" : "#25433c"} />)}
          </g>
        ))}
        {/* red beacon on the ceiling */}
        <g transform="translate(540 120)">
          <rect x={-40} y={-30} width={80} height={30} fill="#3a3f4a" stroke={INK} strokeWidth={6} />
          <path d="M -34,0 Q -34,50 0,52 Q 34,50 34,0 Z" fill={mix("#5a1a1a", RED, alarm)} stroke={INK} strokeWidth={6} />
          {alarm > 0.02 && <circle cx={0} cy={26} r={140} fill={RED} opacity={0.35 * alarm} filter="url(#soft)" />}
        </g>
        {screen ?? <Screen F={F} />}
        {/* the screen's light spilling into the room */}
        <ellipse cx={540} cy={GROUND - 120} rx={700} ry={260} fill={glow} opacity={0.08 + alarm * 0.08} />
      </g>
      <path d={`M ${SX},${SY + SH} L ${SX + SW},${SY + SH} L ${VW + 300},${GROUND + 100} L -300,${GROUND + 100} Z`} fill={glow} opacity={0.07 + alarm * 0.1} style={{ mixBlendMode: "screen" }} />
      {children}
      {/* the console desk */}
      <g filter={blur ? "url(#bgblur)" : undefined}>
        <rect x={-800} y={DESK_Y} width={VW + 1600} height={VH} fill={DESK} stroke={INK} strokeWidth={8} />
        <rect x={-800} y={DESK_Y - 24} width={VW + 1600} height={34} fill={DESK_T} stroke={INK} strokeWidth={7} />
        {Array.from({ length: 16 }, (_, i) => <rect key={i} x={-60 + i * 80} y={DESK_Y + 40} width={44} height={26} rx={5} fill={i % 5 === 2 ? mix("#5a2a2a", RED, alarm) : "#3d4656"} stroke={INK} strokeWidth={4} />)}
        <rect x={-800} y={DESK_Y + 10} width={VW + 1600} height={8} fill={glow} opacity={0.25} />
      </g>
      {desk}
      <Dust F={F} color={alarm > 0.3 ? "#ffd0cc" : "#cfe8ff"} />
      {alarm > 0.02 && <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={RED} opacity={0.12 * alarm} style={{ mixBlendMode: "screen" }} />}
    </g>
  );
};
// the night outside: snowy steppe, stars, the bunker's mound with antennas, three silo hatches
const Steppe: React.FC<{ F: number; open?: number; red?: number; children?: React.ReactNode }> = ({ F, open = 0, red = 0, children }) => (
  <g>
    <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill="#0b1020" />
    {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={rnd("sx" + i) * VW} cy={rnd("sy" + i) * 1100} r={1.5 + rnd("sr" + i) * 2.5} fill="#fff" opacity={0.3 + 0.5 * Math.abs(Math.sin(F * 0.04 + i))} />)}
    <circle cx={820} cy={300} r={70} fill="#e8eef7" opacity={0.85} /><circle cx={820} cy={300} r={160} fill="#e8eef7" opacity={0.08} />
    <path d={`M -800,1180 Q 300,1080 1880,1200 L 1880,${VH + 800} L -800,${VH + 800} Z`} fill="#26304a" />
    <path d={`M -800,1260 Q 540,1180 1880,1290 L 1880,${VH + 800} L -800,${VH + 800} Z`} fill="#3a4766" stroke={INK} strokeWidth={6} />
    {/* bunker mound + antennas */}
    <path d="M 60,1210 Q 260,1040 480,1210 Z" fill="#2c3550" stroke={INK} strokeWidth={6} />
    <path d="M 270,1100 L 270,900 M 230,950 L 310,950 M 240,1000 L 300,1000" stroke={INK} strokeWidth={8} strokeLinecap="round" />
    <circle cx={270} cy={896} r={10} fill={red > 0.05 ? RED : "#7cf0c8"} opacity={0.6 + 0.4 * Math.sin(F * 0.3)} />
    {/* silo hatches */}
    {[560, 760, 960].map((x, k) => (
      <g key={k} transform={`translate(${x} ${1340 + k * 30})`}>
        <ellipse cx={0} cy={0} rx={110} ry={34} fill="#05070d" stroke={INK} strokeWidth={6} />
        {red > 0.02 && <ellipse cx={0} cy={0} rx={90 * open} ry={26 * open} fill={RED} opacity={0.5 * red} />}
        <g transform={`translate(${-open * 150} ${-open * 6})`}><path d="M -110,0 A 110,34 0 0 1 0,-34 L 0,34 A 110,34 0 0 1 -110,0 Z" fill="#59647e" stroke={INK} strokeWidth={6} /></g>
        <g transform={`translate(${open * 150} ${-open * 6})`}><path d="M 110,0 A 110,34 0 0 0 0,-34 L 0,34 A 110,34 0 0 0 110,0 Z" fill="#59647e" stroke={INK} strokeWidth={6} /></g>
      </g>
    ))}
    {red > 0.02 && <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill={RED} opacity={0.1 * red} style={{ mixBlendMode: "screen" }} />}
    {/* light snow */}
    {Array.from({ length: 40 }, (_, i) => { const x = (rnd("nx" + i) * VW + Math.sin(F * 0.02 + i) * 30 + VW) % VW, y = (rnd("ny" + i) * VH + F * (1.5 + rnd("nv" + i))) % VH; return <circle key={"n" + i} cx={x} cy={y} r={3 + rnd("nr" + i) * 3} fill="#fff" opacity={0.5} />; })}
    {children}
  </g>
);
// space: the Earth's limb, high clouds, the sun low on the right, the warning satellite above
const Space: React.FC<{ F: number; glint?: number }> = ({ F, glint = 0 }) => (
  <g>
    <rect x={-800} y={-800} width={VW + 1600} height={VH + 1600} fill="#03050c" />
    {Array.from({ length: 90 }, (_, i) => <circle key={i} cx={rnd("px" + i) * VW} cy={rnd("py" + i) * VH} r={1 + rnd("pr" + i) * 2} fill="#fff" opacity={0.4 + 0.4 * rnd("po" + i)} />)}
    {/* the sun, low on the right, and its light across the frame */}
    <circle cx={1020} cy={720} r={90} fill="#fff6d8" /><circle cx={1020} cy={720} r={240} fill="#ffd98a" opacity={0.18} filter="url(#soft)" />
    <path d="M 1020,720 L -200,1080 L -200,1500 Z" fill="#ffe7b0" opacity={0.07} style={{ mixBlendMode: "screen" }} />
    {/* earth */}
    <circle cx={540} cy={3000} r={1700} fill="#123a5c" stroke="#7fd3ee" strokeWidth={8} />
    <circle cx={540} cy={3000} r={1730} fill="none" stroke="#7fd3ee" strokeWidth={30} opacity={0.18} />
    {/* high clouds; the ones under the satellite's eye catch the sun */}
    {Array.from({ length: 9 }, (_, i) => {
      const x = 40 + i * 130 + Math.sin(F * 0.01 + i) * 10, y = 1360 + Math.abs(i - 4) * 18;
      return <g key={i}><ellipse cx={x} cy={y} rx={90} ry={26} fill="#e8f1fa" opacity={0.85} /><ellipse cx={x + 40} cy={y - 14} rx={50} ry={20} fill="#f6fbff" opacity={0.9} /></g>;
    })}
    {[[300, 1340], [430, 1330], [560, 1335], [690, 1345], [820, 1360]].map(([x, y], i) => (
      <Glint key={"gl" + i} x={x} y={y - 20} t={F < 925 + i * 5 ? 0 : ((F - 925 - i * 5) % 26) / 26} r={46 * glint + 1} />
    ))}
    {glint > 0.01 && [[300, 1340], [430, 1330], [560, 1335], [690, 1345], [820, 1360]].map(([x, y], i) => <circle key={"gg" + i} cx={x} cy={y - 20} r={40} fill="#fff6d8" opacity={0.45 * glint * (0.6 + 0.4 * Math.sin(F * 0.4 + i))} filter="url(#soft)" />)}
    {/* the satellite's view cone down to the clouds */}
    <path d={`M ${330 + Math.sin(F * 0.02) * 10},560 L 200,1360 L 900,1360 Z`} fill="#7fd3ee" opacity={0.07} />
    {/* satellite */}
    <g transform={`translate(${330 + Math.sin(F * 0.02) * 10} ${520 + Math.sin(F * 0.03) * 6}) rotate(-8)`}>
      <rect x={-230} y={-36} width={160} height={72} fill="#2c4f8a" stroke={INK} strokeWidth={6} />
      {[0, 1, 2].map((k) => <path key={k} d={`M ${-230 + (k + 1) * 40},-36 L ${-230 + (k + 1) * 40},36`} stroke="#7fa6e0" strokeWidth={3} />)}
      <rect x={70} y={-36} width={160} height={72} fill="#2c4f8a" stroke={INK} strokeWidth={6} />
      {[0, 1, 2].map((k) => <path key={"b" + k} d={`M ${70 + (k + 1) * 40},-36 L ${70 + (k + 1) * 40},36`} stroke="#7fa6e0" strokeWidth={3} />)}
      <path d="M -70,0 L 70,0" stroke={INK} strokeWidth={8} />
      <rect x={-56} y={-70} width={112} height={140} rx={14} fill="#d9a441" stroke={INK} strokeWidth={7} />
      <ellipse cx={0} cy={80} rx={30} ry={16} fill="#1a2030" stroke={INK} strokeWidth={6} />
      <circle cx={0} cy={84} r={8} fill={glint > 0.3 ? RED : "#7fd3ee"} />
    </g>
  </g>
);

// ---------- props ----------
const RedPhone: React.FC<{ x: number; y: number; s?: number; lifted?: boolean; glow?: number }> = ({ x, y, s = 1, lifted, glow = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {glow > 0.01 && <ellipse cx={0} cy={-40} rx={160} ry={90} fill={RED} opacity={0.25 * glow} filter="url(#soft)" />}
    <path d="M -95,0 L -75,-80 L 75,-80 L 95,0 Z" fill="#b3261e" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <circle cx={0} cy={-40} r={26} fill="#7d1a14" stroke={INK} strokeWidth={5} />
    {!lifted && <Handset />}
  </g>
);
const Handset: React.FC<{ r?: number }> = ({ r = 0 }) => (
  <g transform={`translate(0 -96) rotate(${r})`}>
    <path d="M -110,0 Q -110,-26 -80,-26 L 80,-26 Q 110,-26 110,0 L 92,6 Q 84,-6 60,-6 L -60,-6 Q -84,-6 -92,6 Z" fill="#c9302a" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <rect x={-120} y={-4} width={50} height={28} rx={10} fill="#c9302a" stroke={INK} strokeWidth={6} />
    <rect x={70} y={-4} width={50} height={28} rx={10} fill="#c9302a" stroke={INK} strokeWidth={6} />
  </g>
);
const DeskClock: React.FC<{ x: number; y: number; s?: number; text: string; red?: number }> = ({ x, y, s = 1, text, red = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -100,0 L -86,-120 L 86,-120 L 100,0 Z" fill="#3a3f4a" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <rect x={-74} y={-104} width={148} height={70} rx={6} fill="#081a12" />
    <text x={0} y={-50} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={50} fill={mix("#7cf0c8", "#ff8a80", red)}>{text}</text>
  </g>
);
const clockAt = (F: number) => { const m = 14 + Math.floor(Math.max(0, F - 120) / 260) + (F > 797 ? Math.min(4, Math.floor((F - 797) / 15) + 1) : 0); return `00:${String(Math.min(59, m)).padStart(2, "0")}`; };

// ---------- cast ----------
type P = Partial<FigureProps> & { x: number; y: number };
const You: React.FC<P> = (p) => <Figure coat={TEAL} hair="tuft" {...p} />;

// ---------- shots ----------
const ALL5 = [289, 365, 396, 424, 429];
const SHOTS: ShotDef[] = [
  // A · 1983, past midnight: you on duty at the console, the wall screen glowing blue, the desk clock reads 00:14
  { from: 0, to: 140, z0: 1.0, z1: 1.07, fx: 540, fy: 1000, render: (f) => {
    const F = f;
    return (
      <Hand F={F}><Cam k={1.08} cx={540} cy={1000}>
        <Bunker F={F} desk={<DeskClock x={830} y={DESK_Y - 22} s={1.1} text={clockAt(F)} />}>
          <You x={330} y={GROUND} s={1.6} mood="neutral" look={[10, -14]} headTilt={-4} blink={blinkAt(F, 1)} armR={40} elbowR={30} />
        </Bunker>
      </Cam></Hand>
    );
  } },
  // B · "Watch the sky for nuclear missiles": the screen, the satellite gliding along its orbit, the radar sweep
  { from: 140, to: 222, z0: 1.0, z1: 1.1, fx: 540, fy: 600, render: (f) => {
    const F = f + 140;
    return (
      <Hand F={F} amt={0.7}><Cam k={1.15} cx={540} cy={580}>
        <Bunker F={F} screen={<Screen F={F} sat />} />
      </Cam></Hand>
    );
  } },
  // C · "Then the alarm screams": the room goes red, the beacon spins, you jolt
  { from: 222, to: 287, z0: 1.0, z1: 1.06, fx: 540, fy: 1000, render: (f) => {
    const F = f + 222;
    const al = alarmAt(F, 224);
    return (
      <Hand F={F}><Shake F={F} at={[244]} amp={22}><Cam k={1.08} cx={540} cy={1000}>
        <Bunker F={F} alarm={al} screen={<Screen F={F} alarm={al} />} desk={<DeskClock x={830} y={DESK_Y - 22} s={1.1} text={clockAt(F)} red={al} />}>
          <You x={330} y={GROUND} s={1.6} mood={F > 238 ? "surprised" : "neutral"} look={[10, -16]} headTilt={F > 238 ? 4 : -4} blink={blinkAt(F, 2)}
            armR={F > 240 ? 70 : 40} elbowR={30} armL={F > 240 ? 40 : -10} bob={F > 240 && F < 252 ? -12 : 0} />
        </Bunker>
      </Cam></Shake></Hand>
    );
  } },
  // D · "One American missile… launched": a red track rises off the left continent; the screen's plate flashes LAUNCH
  { from: 287, to: 360, z0: 1.0, z1: 1.1, fx: 540, fy: 560, render: (f) => {
    const F = f + 287;
    const al = alarmAt(F, 224);
    return (
      <Hand F={F} amt={0.7}><Shake F={F} at={[332]} amp={12}><Cam k={1.15} cx={540} cy={580}>
        <Bunker F={F} alarm={al * 0.6} screen={<Screen F={F} alarm={al} starts={[289]} label={pop(F, 332, 8)} />} />
      </Cam></Shake></Hand>
    );
  } },
  // E · "Then another. And another. Five." — you in front of the screen as the tracks multiply
  { from: 360, to: 457, z0: 1.0, z1: 1.08, fx: 540, fy: 900, render: (f) => {
    const F = f + 360;
    const al = alarmAt(F, 224);
    return (
      <Hand F={F}><Shake F={F} at={[429]} amp={14}><Cam k={1.12} cx={540} cy={900}>
        <Bunker F={F} alarm={al} screen={<Screen F={F} alarm={al} starts={[250, 365, 396, 424, 429]} label={1} />}>
          <You x={290} y={GROUND} s={1.6} mood="surprised" look={[12, -18]} headTilt={5} blink={blinkAt(F, 3)} sweat={ramp(F, 400, 430)} armR={50} elbowR={40} armL={20} />
        </Bunker>
      </Cam></Shake></Hand>
    );
  } },
  // F · "The rules say: report it." The red phone on the desk lights up; you look down at it
  { from: 457, to: 527, z0: 1.0, z1: 1.1, fx: 560, fy: 1150, render: (f) => {
    const F = f + 457;
    const al = alarmAt(F, 224);
    return (
      <Hand F={F} amt={0.8}><Cam k={1.6} cx={560} cy={1080}>
        <Bunker F={F} alarm={al} blur screen={<Screen F={F} alarm={al} starts={[0, 0, 0, 0, 0]} label={1} />}
          desk={<RedPhone x={700} y={DESK_Y - 8} s={1.2} glow={ramp(F, 490, 505) * (0.6 + 0.4 * al)} />}>
          <You x={380} y={GROUND} s={1.15} mood="worried" look={[16, 8]} headTilt={8} blink={blinkAt(F, 4)} sweat={1} armR={keys(F, [[460, 40], [497, 72]])} elbowR={20} />
        </Bunker>
      </Cam></Hand>
    );
  } },
  // G · "And your side fires back": outside in the snow, the silo hatches slide open under a red glow
  { from: 527, to: 587, z0: 1.0, z1: 1.08, fx: 700, fy: 1250, render: (f) => {
    const F = f + 527;
    const open = eio(ramp(F, 534, 572));
    return (
      <Hand F={F}><Shake F={F} at={[565]} amp={16}><Cam k={1.45} cx={760} cy={1260}>
        <Steppe F={F} open={open} red={alarmAt(F, 530) * 0.8 + 0.2} />
      </Cam></Shake></Hand>
    );
  } },
  // H · "But something feels wrong." Close-up: you stare at the screen, the alarm slows
  { from: 587, to: 647, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 587;
    const al = alarmAt(F, 224, 99999, 34) * 0.6;
    return (
      <Hand F={F} amt={0.6}><Cam k={2.0} cx={430} cy={1100}>
        <Bunker F={F} alarm={al} blur screen={<Screen F={F} alarm={al} starts={[0, 0, 0, 0, 0]} label={1} />}>
          <You x={420} y={GROUND} s={1.15} mood={F > 600 ? "worried" : "surprised"} look={[14, -16]} headTilt={-6} blink={blinkAt(F, 5)} sweat={1} armR={40} elbowR={30} />
        </Bunker>
      </Cam></Hand>
    );
  } },
  // I · "Why start a war… with only five?" A real first strike flashes as hundreds of ghost tracks, fades, and only five are left
  { from: 647, to: 732, z0: 1.0, z1: 1.08, fx: 540, fy: 560, render: (f) => {
    const F = f + 647;
    const ghost = ramp(F, 652, 666) * (1 - ramp(F, 688, 702));
    const al = alarmAt(F, 224, 99999, 34) * 0.5;
    return (
      <Hand F={F} amt={0.7}><Shake F={F} at={[703]} amp={10}><Cam k={1.15} cx={540} cy={580}>
        <Bunker F={F} alarm={al} screen={<Screen F={F} alarm={al} starts={[0, 0, 0, 0, 0]} ghost={ghost} label={1 - ghost * 0.7} />} />
      </Cam></Shake></Hand>
    );
  } },
  // J · "So you tell them it's a false alarm." You lift the handset and speak, calm now
  { from: 732, to: 797, z0: 1.0, z1: 1.07, fx: 540, fy: 1050, render: (f) => {
    const F = f + 732;
    const up = eout(ramp(F, 736, 750));
    const al = alarmAt(F, 224, 99999, 34) * 0.4 * (1 - ramp(F, 770, 790));
    return (
      <Hand F={F} amt={0.8}><Cam k={1.45} cx={540} cy={1050}>
        <Bunker F={F} alarm={al} blur screen={<Screen F={F} alarm={al} starts={[0, 0, 0, 0, 0]} label={1 - ramp(F, 770, 790)} />}
          desk={<RedPhone x={690} y={DESK_Y - 8} s={1.2} lifted={up > 0.2} />}>
          <You x={420} y={GROUND} s={1.15} mood={F > 760 ? "neutral" : "worried"} look={[6, -4]} blink={blinkAt(F, 6)} sweat={1 - ramp(F, 770, 795) * 0.5}
            armR={lerp(60, 120, up)} elbowR={lerp(20, 80, up)} holdR={up > 0.2 ? <g transform="rotate(-70) scale(0.5) translate(0 96)"><Handset /></g> : undefined} />
        </Bunker>
      </Cam></Hand>
    );
  } },
  // K · "And you wait…" Insert: the desk clock ticks over minute by minute; your shadow beside it
  { from: 797, to: 832, z0: 1.0, z1: 1.08, fx: 830, fy: 1180, render: (f) => {
    const F = f + 797;
    return (
      <Hand F={F} amt={0.5}><Cam k={2.6} cx={800} cy={1180}>
        <Bunker F={F} blur desk={<DeskClock x={830} y={DESK_Y - 22} s={1.1} text={clockAt(F)} />} />
      </Cam></Hand>
    );
  } },
  // L · "Nothing hits." Outside: quiet snow, the hatches stay shut, the beacon on the antenna is green again
  { from: 832, to: 872, z0: 1.0, z1: 1.05, fx: 540, fy: 1100, render: (f) => {
    const F = f + 832;
    return <Hand F={F} amt={0.5}><Cam k={1.25} cx={600} cy={1180}><Steppe F={F} open={0} red={0} /></Cam></Hand>;
  } },
  // M · "The satellite was fooled… by sunlight on the clouds." In orbit: the sun glints off high clouds under the satellite's eye
  { from: 872, to: 977, z0: 1.0, z1: 1.1, fx: 540, fy: 1000, render: (f) => {
    const F = f + 872;
    return <Hand F={F} amt={0.6}><Cam k={1.0} cx={540} cy={1200}><Space F={F} glint={ramp(F, 922, 935)} /></Cam></Hand>;
  } },
  // N · "That officer was Stanislav Petrov." Back in the calm blue room, you lean back and breathe out
  { from: 977, to: 1052, z0: 1.0, z1: 1.07, fx: 540, fy: 1000, render: (f) => {
    const F = f + 977;
    return (
      <Hand F={F}><Cam k={1.08} cx={540} cy={1000}>
        <Bunker F={F} desk={<g><DeskClock x={830} y={DESK_Y - 22} s={1.1} text="00:31" /><RedPhone x={620} y={DESK_Y - 8} s={0.9} /></g>}>
          <You x={330} y={GROUND} s={1.6} mood={F > 1000 ? "happy" : "neutral"} look={[8, -6]} headTilt={-6} blink={blinkAt(F, 7)} sweat={0.4 * (1 - ramp(F, 990, 1040))}
            armR={keys(F, [[980, 30], [998, 120], [1030, 120], [1045, 30]])} elbowR={keys(F, [[980, 20], [998, 80], [1030, 80], [1045, 20]])} armL={-10} />
        </Bunker>
      </Cam></Hand>
    );
  } },
  // O · "Would you have trusted the machine?" Close-up: you look at us; behind you the screen blinks LAUNCH once more
  { from: 1052, to: FILM_FRAMES, z0: 1.0, z1: 1.08, fx: 540, fy: 1000, render: (f) => {
    const F = f + 1052;
    const toCam = F > 1066;
    const lab = ramp(F, 1088, 1094);
    return (
      <Hand F={F} amt={0.7}><Cam k={2.1} cx={500} cy={1080}>
        <Bunker F={F} alarm={lab * 0.4} blur screen={<Screen F={F} alarm={lab * 0.6} starts={lab > 0 ? [0, 0, 0, 0, 0] : []} label={lab} />}>
          <You x={480} y={GROUND} s={1.15} mood={toCam ? "worried" : "neutral"} look={toCam ? [0, 2] : [14, -14]} headTilt={toCam ? -4 : -6} blink={blinkAt(F, 8)} armR={30} elbowR={20} />
        </Bunker>
      </Cam></Hand>
    );
  } },
];

const Defs: React.FC = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
      <filter id="bgblur"><feGaussianBlur stdDeviation="6" /></filter>
      <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7fd3ee" stopOpacity="0" /><stop offset="1" stopColor="#7fd3ee" stopOpacity="0.6" /></linearGradient>
      <linearGradient id="scrshine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <radialGradient id="vig" cx="0.5" cy="0.45" r="0.8"><stop offset="0.5" stopColor="#05070d" stopOpacity="0" /><stop offset="1" stopColor="#05070d" stopOpacity="0.6" /></radialGradient>
      <linearGradient id="capShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#05070d" stopOpacity="0" /><stop offset="0.4" stopColor="#05070d" stopOpacity="0.45" /><stop offset="1" stopColor="#05070d" stopOpacity="0.55" /></linearGradient>
    </defs>
  </svg>
);

export const AlarmFilm: React.FC = () => {
  const f = useCurrentFrame();
  const fade = Math.max(1 - ramp(f, 0, 9), ramp(f, FILM_FRAMES - 16, FILM_FRAMES - 1), f >= 870 && f < 872 ? 1 : 0);
  return (
    <AbsoluteFill style={{ backgroundColor: ROOM }}>
      <Soundtrack total={FILM_FRAMES} voice={staticFile("projects/false-alarm/narration.wav")} voiceEnd={VOICE_END} music="music_tense" musicLen={FILM_FRAMES} amb="amb_room_tone" ambVol={0.45} sfx={SFX} />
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

// 9:16 cover: you in the red alarm light, five tracks on the screen
export const AlarmThumb: React.FC = () => {
  const F = 440;
  return (
    <AbsoluteFill style={{ backgroundColor: ROOM }}>
      <Defs />
      <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", inset: 0 }}>
        <Cam k={1.12} cx={540} cy={960}>
          <Bunker F={F} alarm={0.9} screen={<Screen F={F} alarm={0.9} starts={[0, 0, 0, 0, 0]} label={1} />}>
            <You x={290} y={GROUND} s={1.6} mood="surprised" look={[12, -18]} headTilt={5} blink={1} sweat={1} armR={50} elbowR={40} armL={20} />
          </Bunker>
        </Cam>
        <rect width={VW} height={VH} fill="url(#vig)" />
        <text x={540} y={1380} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={112} fill="#fff" stroke={INK} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round">5 MISSILES.</text>
        <text x={540} y={1510} textAnchor="middle" fontFamily={CAPTION_FONT} fontWeight={800} fontSize={112} fill="#ffd84a" stroke={INK} strokeWidth={22} paintOrder="stroke" strokeLinejoin="round">REPORT IT?</text>
      </svg>
    </AbsoluteFill>
  );
};
