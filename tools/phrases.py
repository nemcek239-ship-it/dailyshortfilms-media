"""Build a phrase-level transcript from a narration and its script.
usage: python3 tools/phrases.py narration.mp3 script_phrases.txt out_transcript.json
script_phrases.txt: one phrase per line, in spoken order, split where the narrator pauses ("..." and sentence ends).
silencedetect must find exactly as many speech regions as there are lines; the script prints both lists when they differ
so you can merge/split lines (or adjust -n/-d) until they match. Word times inside a phrase are spread by syllables;
run tools/align.py afterwards to snap words to the audio."""
import sys, re, json, subprocess
audio, plist, out = sys.argv[1:4]
P = [l.strip() for l in open(plist) if l.strip()]
for n, d in [(-40, 0.18), (-38, 0.15), (-42, 0.22), (-40, 0.25), (-35, 0.12)]:
    log = subprocess.run(["ffmpeg", "-i", audio, "-af", f"silencedetect=n={n}dB:d={d}", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]; en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio], capture_output=True, text=True).stdout)
    if st and st[0] < 0.05: st, en = st[1:], en[1:] if en and en[0] < 0.3 else en
    starts = [0.05] + en; ends = st + [dur]
    R = [(a, b) for a, b in zip(starts, ends) if b - a > 0.1]
    if len(R) == len(P): break
if len(R) != len(P):
    print(f"MISMATCH: {len(R)} regions vs {len(P)} lines"); [print(f"{a:6.2f}-{b:6.2f}") for a, b in R]; sys.exit(1)
syl = lambda w: max(1, len(re.findall(r"[aeiouy]+", w.lower().replace("-", " "))))
segs = []
for (a, b), t in zip(R, P):
    ws = t.split(); wt = [syl(w) + 0.6 for w in ws]; T = sum(wt); cur = a; words = []
    for w, k in zip(ws, wt):
        dd = (b - a) * k / T; words.append({"w": w, "s": round(cur, 3), "e": round(cur + dd, 3)}); cur += dd
    segs.append({"s": round(a, 3), "e": round(b, 3), "t": t, "words": words})
json.dump(segs, open(out, "w"), indent=1)
for (a, b), t in zip(R, P): print(f"{a:6.2f} {b:6.2f}  {t}")
