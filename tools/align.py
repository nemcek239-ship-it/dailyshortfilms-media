import json, re, sys
from pocketsphinx import Decoder
transcript = json.load(open(sys.argv[1]))
pcm = open(sys.argv[2], "rb").read()
out = []
for seg in transcript:
    a, b = seg["s"], seg["e"]
    words = [w["w"] for w in seg["words"]]
    SUB = {"bazerman's": ["bazaar", "man's"], "stanislav": ["stan", "is", "love"], "petrov": ["pet", "trough"], "okene": ["oh", "ken", "nay"]}
    norm = lambda w: [x for t in re.sub(r"[^a-z' ]", " ", w.lower().replace("-", " ")).split() for x in SUB.get(t, [t])]
    toks = []; owner = []
    for i, w in enumerate(words):
        for t in norm(w): toks.append(t); owner.append(i)
    chunk = pcm[int(max(0, a - 0.08) * 16000) * 2: int((b + 0.08) * 16000) * 2]
    starts = None
    try:
        d = Decoder()
        d.set_align_text(" ".join(toks))
        d.start_utt(); d.process_raw(chunk, full_utt=True); d.end_utt()
        segs = [s for s in d.seg() if s.word not in ("<s>", "</s>", "<sil>", "[NOISE]")]
        if len(segs) == len(toks):
            starts = {}
            for s, o in zip(segs, owner):
                t0 = max(0, a - 0.08) + s.start_frame / 100
                starts.setdefault(o, t0)
    except Exception as e:
        print("fallback", seg["t"], e, file=sys.stderr)
    nw = []
    for i, w in enumerate(seg["words"]):
        s0 = starts[i] if starts and i in starts else w["s"]
        nw.append({"w": w["w"], "s": round(s0, 3), "e": w["e"]})
    for i in range(len(nw) - 1): nw[i]["e"] = max(nw[i]["s"] + 0.05, nw[i + 1]["s"])
    nw[-1]["e"] = b
    out.append({**seg, "words": nw, "aligned": bool(starts)})
json.dump(out, open(sys.argv[3], "w"), indent=1)
print(sum(s["aligned"] for s in out), "of", len(out), "phrases aligned")
