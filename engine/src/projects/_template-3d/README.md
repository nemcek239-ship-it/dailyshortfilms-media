# 3D template (toon 3D, React Three Fiber in Remotion)

Pilot: "The Last Door" (first 13 s). Copy this folder to `engine/src/projects/<slug>/`, keep `kit3d.tsx` + `kit.tsx`, write a new `Film.tsx`.
- `kit3d.tsx`: soft toon ramp, inverted-hull ink (world-space width, set ink 0.012–0.016, character ink 0.02), egg-head `Character`
  (moods: neutral, happy, worried, surprised, scared, sly, determined; blink, look, headTurn, arms/elbows, walk, sweat, hair tuft/bun, glasses),
  `Painted` unlit text for props (timers, signs, price tags), camera beats (`CamKey` list → `camAt`, smootherstep moves, drift between beats, `kick` shakes).
- Render ALWAYS with `--gl=swangle --timeout=240000 --browser-executable=/usr/bin/google-chrome` (cloud has no GPU; WebGL runs on SwiftShader).
  Speed ≈ 0.5–1 s per 1080×1920 frame with --concurrency=2 → a 35 s film takes ~10–20 min; budget for it.
- Look rules (toon-3d-shorts, threejs-cinematic-look): night = luminous blue (hemisphere #5a6ad0/#141a3a), one warm practical (point light, decay 2),
  a cool key/rim from behind (directional, shadows 2048, bias −0.0005, normalBias 0.025), fogExp2 = horizon colour, ACES tone mapping,
  skin ≤ 0.95, wall details ≥ 1 cm proud (no z-fight). Camera: a new framing every ~1 s, pushes > pulls, fov 42–66, look point a few metres ahead,
  inserts fill ~half the frame, faces at 30–45 % of the height, captions sit at y 1380 (bottom 300 px free).
- Determinism: everything is a function of the frame (no Math.random / Date / useFrame deltas). Water/cloth: displace vertices from `f`.
- Captions: pop-in word captions from `kit.tsx` (owner's choice), HTML overlay above the canvas.
