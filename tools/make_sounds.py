import sys, os, subprocess, numpy as np, soundfile as sf
OUT = sys.argv[1]; SR = 48000; rng = np.random.default_rng(11)
t_ = lambda d: np.arange(int(d * SR)) / SR
def env(n, a, r):
    e = np.ones(n); A = int(a * SR)
    if A: e[:A] = np.linspace(0, 1, A)
    return e * np.exp(-np.arange(n) / (r * SR))
def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0; return np.fft.irfft(X, len(x))
def save(name, x, peak=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * peak; w = f"/tmp/{name}.wav"; sf.write(w, np.column_stack([x, x]), SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", w, "-b:a", "192k", f"{OUT}/{name}.mp3"], check=True)
def tone(fr, d, harm=(1, .5, .25), dec=0.4, a=0.003):
    t = t_(d); return sum(h * np.sin(2 * np.pi * fr * (k + 1) * t) for k, h in enumerate(harm)) * env(len(t), a, dec)
noise = lambda d: rng.standard_normal(int(d * SR))
def place(total, items):
    x = np.zeros(int(total * SR))
    for at, y in items:
        s = int(at * SR); e = min(len(x), s + len(y)); x[s:e] += y[:e - s]
    return x
save("sfx_tick", bp(noise(0.05), 2500, 9000) * env(int(0.05 * SR), 0.001, 0.008) + 0.5 * tone(1800, 0.05, (1,), 0.01), 0.6)
save("sfx_coin", tone(3150, 0.7, (1, .5, .3), 0.12) + 0.6 * tone(4720, 0.7, (1,), 0.08) + 0.3 * bp(noise(0.7), 4000, 9000) * env(int(0.7 * SR), 0.001, 0.02), 0.55)
save("sfx_riffle", place(1.2, [(i * 0.035, bp(noise(0.03), 1200, 7000) * env(int(0.03 * SR), 0.001, 0.008)) for i in range(32)]), 0.6)
save("sfx_slam", np.sin(2 * np.pi * np.cumsum(np.linspace(90, 40, int(0.6 * SR))) / SR) * env(int(0.6 * SR), 0.001, 0.12) + 0.5 * bp(noise(0.6), 80, 1500) * env(int(0.6 * SR), 0.001, 0.05), 0.95)
save("sfx_lock", place(0.6, [(0, bp(noise(0.08), 1500, 8000) * env(int(0.08 * SR), 0.001, 0.02) + 0.6 * tone(2200, 0.08, (1, .6), 0.02)), (0.18, bp(noise(0.06), 2000, 9000) * env(int(0.06 * SR), 0.001, 0.012) + tone(1500, 0.06, (1, .5, .4), 0.05))]), 0.7)
save("sfx_latch", place(0.4, [(0, tone(1900, 0.1, (1, .5), 0.015) + bp(noise(0.1), 2000, 8000) * env(int(0.1 * SR), 0.001, 0.01)), (0.09, tone(1600, 0.1, (1, .5), 0.015))]), 0.6)
save("sfx_money", place(1.8, [(rng.uniform(0, 1.4), bp(noise(0.12), 800, 6000) * env(int(0.12 * SR), 0.005, 0.04) * rng.uniform(0.3, 1)) for _ in range(40)]) * np.linspace(1, 0.4, int(1.8 * SR)), 0.7)
save("sfx_thud", np.sin(2 * np.pi * np.cumsum(np.linspace(110, 50, int(0.5 * SR))) / SR) * env(int(0.5 * SR), 0.002, 0.12) + 0.3 * bp(noise(0.5), 60, 600) * env(int(0.5 * SR), 0.001, 0.04), 0.9)
save("sfx_reveal_hit", np.sin(2 * np.pi * np.cumsum(np.linspace(70, 36, int(1.8 * SR))) / SR) * env(int(1.8 * SR), 0.004, 0.45) + 0.25 * bp(noise(1.8), 200, 3000) * env(int(1.8 * SR), 0.01, 0.35), 0.9)
tick = lambda: bp(noise(0.04), 2500, 9000) * env(int(0.04 * SR), 0.001, 0.006)
save("sfx_timer", place(4.4, [(i * (0.2 * 0.93 ** i), tick() * (0.5 + 0.5 * (i % 2))) for i in range(60) if i * (0.2 * 0.93 ** i) < 4.3]), 0.5)
al = sum(np.sign(np.sin(2 * np.pi * 880 * t_(0.12))) * env(int(0.12 * SR), 0.002, 0.2) for _ in range(1))
save("sfx_alarm", place(0.8, [(0, al * 0.5), (0.25, al * 0.5), (0.5, al * 0.5)]), 0.35)
save("sfx_poof", bp(noise(1.2), 100, 2500) * env(int(1.2 * SR), 0.02, 0.25) + 0.6 * np.sin(2 * np.pi * np.cumsum(np.linspace(80, 40, int(1.2 * SR))) / SR) * env(int(1.2 * SR), 0.002, 0.15), 0.85)
g = t_(0.45); save("sfx_gulp", np.sin(2 * np.pi * np.cumsum(np.concatenate([np.linspace(220, 420, len(g) // 2), np.linspace(420, 160, len(g) - len(g) // 2)])) / SR) * np.sin(np.pi * g / 0.45) ** 2 * 0.8, 0.5)
save("sfx_ding", place(1.4, [(0, tone(1568, 1.2, (1, .4, .2), 0.35)), (0.16, tone(2093, 1.2, (1, .4, .2), 0.35))]), 0.55)
# music: tense, 100 BPM, low pulse + plucked minor ostinato + string pad, 50 s, lift near the end
D = 50.0; N = int(D * SR); m = np.zeros(N); beat = 0.6
mid = lambda n: 440 * 2 ** ((n - 69) / 12)
prog = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]]  # Dm Bb Gm A
def add(at, y, v):
    s = int(at * SR)
    if s >= N: return
    e = min(N, s + len(y)); m[s:e] += v * y[:e - s]
bar = 4 * beat
for b in range(int(D / bar) + 1):
    ch = prog[b % 4]; t0 = b * bar; lift = 1.0 if t0 < 34 else 1.3
    L = int(bar * SR); tt = np.arange(L) / SR
    pad = sum(np.sin(2 * np.pi * mid(n) * tt + 0.3 * np.sin(2 * np.pi * 5 * tt)) for n in ch) * (0.5 - 0.5 * np.cos(2 * np.pi * np.minimum(tt / bar, 1)))
    add(t0, pad, 0.05 * lift)
    for q in range(4): add(t0 + q * beat, tone(mid(ch[0] - 12), 0.4, (1, .3), 0.12), 0.32)
    pat = [0, 1, 2, 1, 0, 2, 1, 2]
    for k, idx in enumerate(pat):
        add(t0 + k * beat / 2, tone(mid(ch[idx] + 12), 0.4, (1, .35, .1), 0.07), 0.14 * lift)
    for k in range(8): add(t0 + k * beat / 2, tick(), 0.08)
fade = np.ones(N); fade[-int(2.5 * SR):] = np.linspace(1, 0, int(2.5 * SR)); fade[:int(0.5 * SR)] = np.linspace(0, 1, int(0.5 * SR))
save("music_tense", m * fade, 0.7)
print("ok")
