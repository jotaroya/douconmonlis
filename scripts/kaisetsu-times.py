#!/usr/bin/env python3
"""解説の1文ごとに、問題ごとの音声の中の「何秒から何秒か」を調べて、サイトが読む public/kaisetsu/*.json を作る。
使い方: python3 scripts/kaisetsu-times.py <kaisetsu/回.json> <問題ごとの音声のフォルダ> <出力.json>
必要: pip install pocketsphinx、ffmpeg
音声認識に「台本にある文だけ」を聞かせて、文の時刻を出す。台本の全文が順番どおり見つからなければ止まる。
「？」が出た文は、時刻がずれている。前に日本語（［登校中の対話］など）が入っている問題は、
英文が始まる少し前の秒を "from" に書くと直る。短い Oh! などは、合っていても「？」になることがある。"""
import json, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pocketsphinx import Decoder, Config

EXTRA = {  # 辞書にない名前
    "maina": "M AY N AH", "masato": "M AH S AA T OW", "akiko": "AH K IY K OW", "dok": "D AO K", "mali": "M AA L IY", "chai": "CH AY", "becky's": "B EH K IY Z", "becky": "B EH K IY", "amira": "AH M IH R AH",
}
ROMAJI = [("sh", "SH"), ("ch", "CH"), ("ts", "T S"), ("ky", "K Y"), ("ry", "R Y"), ("ny", "N Y"), ("hy", "HH Y"), ("gy", "G Y"), ("j", "JH"), ("k", "K"), ("s", "S"), ("t", "T"), ("n", "N"),
          ("h", "HH"), ("f", "F"), ("m", "M"), ("y", "Y"), ("r", "R"), ("w", "W"), ("g", "G"), ("z", "Z"), ("d", "D"), ("b", "B"), ("p", "P"),
          ("a", "AA"), ("i", "IY"), ("u", "UW"), ("e", "EH"), ("o", "OW")]
def romaji(w):  # 日本の名前・地名は、つづりから読みを作る
    out, w = [], w.removesuffix("'s") + ("z" if w.endswith("'s") else "")
    while w:
        for a, b in ROMAJI:
            if w.startswith(a): out.append(b); w = w[len(a):]; break
        else: return None
    return " ".join(out)
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "0 0 twenty thirty forty fifty sixty seventy eighty ninety".split()
ORD = {"one": "first", "two": "second", "three": "third", "five": "fifth", "eight": "eighth", "nine": "ninth", "twelve": "twelfth"}
def num(n):  # 数字の読み。4けたは年として読む
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    if 1100 <= n < 2000 or 2010 <= n < 2100: return num(n // 100) + " " + (num(n % 100) if n % 100 > 9 else "o " + ONES[n % 100])
    a, b = divmod(n, 1000 if n >= 1000 else 100)
    return num(a) + (" thousand" if n >= 1000 else " hundred") + (" " + num(b) if b else "")
def ordinal(n):
    *a, w = num(n).split()
    return " ".join(a + [ORD.get(w) or (w[:-1] + "ieth" if w[-1] == "y" else w + "th")])
FILL = ["question", "question one", "question two", "question three", "number one", "number two", "number three", "number four", "a", "b", "c"]

def words(en):
    t = en.lower().replace("’", "'").replace(" '", "'").replace("p.m.", "p m").replace("a.m.", "a m").replace("p.e.", "p e").replace("u.s.", "u s").replace("u.k.", "u k").replace("-", " ")
    t = re.sub(r"\bmr\.", "mister", t).replace("mrs.", "missus").replace("abc", "a b c")
    t = re.sub(r"(\d),(\d{3})", r"\1\2", t)
    t = re.sub(r"(\d+):(\d\d)", lambda m: num(int(m[1])) + ("" if m[2] == "00" else " " + num(int(m[2]))), t)
    t = re.sub(r"(\d+)(?:st|nd|rd|th)\b", lambda m: ordinal(int(m[1])), t)
    t = re.sub(r"\d+", lambda m: num(int(m[0])), t)
    return [w for w in (x.strip("'") for x in re.findall(r"[a-z']+", t)) if w]

def read(path, rate=16000):
    return subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"], capture_output=True, check=True).stdout

def silences(path):
    err = subprocess.run(["ffmpeg", "-i", path, "-af", "silencedetect=n=-38dB:d=0.12", "-f", "null", "-"], capture_output=True, text=True).stderr
    a = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", err)]
    b = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return list(zip(a, b + [1e9] * (len(a) - len(b))))

def decoder(sents, grammar, wide=False):
    dec = Decoder(Config(lm=None, maxhmmpf=12000 if wide else 3000, loglevel="FATAL", **({"beam": 1e-80, "wbeam": 1e-60, "pbeam": 1e-80} if wide else {})))
    for w in {w for s in sents for w in s}:
        if dec.lookup_word(w) is not None: continue
        if w in EXTRA: dec.add_word(w, EXTRA[w], True)
        elif romaji(w): dec.add_word(w, romaji(w), True)
        else: raise SystemExit(f"辞書にない言葉: {w}（EXTRA に足す）")
    dec.add_jsgf_string("g", "#JSGF V1.0; grammar g; <fill> = " + " | ".join(FILL) + "; " + grammar)
    dec.activate_search("g")
    return dec

def hear(dec, pcm):
    dec.start_utt(); dec.process_raw(pcm, full_utt=True); dec.end_utt()
    return [(re.sub(r"\(\d+\)$", "", s.word), s.start_frame / 100, (s.end_frame + 1) / 100) for s in (dec.seg() or []) if s.word[0] not in "<[("]

def align(job):
    unit, path, sents, skip = job
    pcm = read(path)
    if skip == "auto":  # 「No.1」「登校中の対話」のあとの、長めの間の次から
        gaps = [(e - s, e) for s, e in silences(path) if s > 1.5 and e < 7.5]
        skip = max(0, max(gaps)[1] - .2)
    pcm = bytes(int(skip * 16000) * 2) + pcm[int(skip * 16000) * 2:]
    # 1. 台本の順に並べて、時刻を出す（1回読みか2回読みかも、ここで決まる）
    once = " [<fill>] ".join(" ".join(s) for s in sents)
    order = f"<all> = [<fill>] {once}; public <s> = <all> [<all>];"
    segs = hear(decoder(sents, order), pcm) or hear(decoder(sents, order, True), pcm)  # 途中で見失ったら、さがす幅を広げてもう一度
    out, pos, reads = [[] for _ in sents], 0, 0
    names = [s[0] for s in segs]
    while True:
        p, got = pos, []
        for s in sents:
            i = next((i for i in range(p, min(p + 4, len(names) - len(s) + 1)) if names[i:i + len(s)] == s), None)
            if i is None: break
            got.append((i, len(s))); p = i + len(s)
        if len(got) < len(sents): break
        for k, (i, n) in enumerate(got): out[k].append([segs[i][1], segs[i + n - 1][2]])
        reads += 1; pos = p
    sil = silences(path)
    # 文の頭と終わりを、近くの無音に合わせる
    for spans in out:
        for sp in spans:
            st = [e for s, e in sil if abs(e - sp[0]) < .35]; en = [s for s, e in sil if abs(s - sp[1]) < .35]
            sp[0] = round(max(0, (min(st, key=lambda x: abs(x - sp[0])) if st else sp[0]) - .08), 2)
            sp[1] = round((min(en, key=lambda x: abs(x - sp[1])) if en else sp[1]) + .12, 2)
    # 2. 切り出した所だけを聞かせて、台本のどの文に聞こえるかを確かめる（1とは別に当てる）
    free = decoder(sents, "public <s> = " + " | ".join(dict.fromkeys(" ".join(s) for s in sents)) + ";")
    ng = []
    for k, spans in enumerate(out):
        for n, (a, b) in enumerate(list(spans)):
            h = [s[0] for s in hear(free, pcm[int(a * 16000) * 2:int(b * 16000) * 2])]
            if h == sents[k]: continue
            if n: spans.remove([a, b]); continue  # 2回目の読みは、今読んでいる文の色づけにしか使わないので、合わなければ外す
            # 頭に「Question No.1」などが入ってしまったときは、中の無音で切り直して、台本に合う切り方をさがす
            inner = [(x, y) for x, y in sil if a + .2 < x and y < b - .2]
            for y, z in [(y, b) for _, y in inner] + [(a, x) for x, _ in inner]:
                y, z = (round(y - .08, 2), z) if z == b else (y, round(z + .12, 2))
                if [s[0] for s in hear(free, pcm[int(y * 16000) * 2:int(z * 16000) * 2])] == sents[k]:
                    spans[0] = [y, z]; break
            else: ng.append(f"{a}-{b}秒 台本「{' '.join(sents[k])}」→「{' '.join(h)}」")
    return unit, reads, out, ng

if __name__ == "__main__":
    src, folder, dest = sys.argv[1:4]
    data = json.load(open(src, encoding="utf-8"))
    jobs = []
    for u, v in data["units"].items():
        for line in v["lines"]:
            line[1] = [c.split("|") for c in line[1].split(" / ")]
        spoken = [w for w in (words(" ".join(c[1] for c in l[1])) for l in v["lines"]) if w]
        jobs.append((u, f"{folder}/{u}.mp3", spoken, v.pop("from", 0)))
    bad = 0
    with ProcessPoolExecutor() as ex:
        for u, reads, spans, ng in ex.map(align, sorted(jobs, key=lambda j: -len(j[2]))):
            print(u, f"{reads}回読み・{len(spans)}文", "" if reads else "★台本と合わない", *["\n   ？ " + x for x in ng], flush=True)
            bad += not reads
            it = iter(spans)
            v = data["units"][u]
            v["lines"] = [{"sp": l[0], "ch": l[1], "ja": l[2], "t": next(it) if words(" ".join(c[1] for c in l[1])) else []} for l in v["lines"]]
    if bad: raise SystemExit(f"{bad}本が台本と合わない")
    json.dump(data, open(dest, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
