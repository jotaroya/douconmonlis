#!/usr/bin/env python3
"""手で書く kaisetsu/src/<回>.txt を、kaisetsu/<回>.json にする。
@番号 [from=秒]／L 話す人 = 役|英|日 / … = 訳／C 話す人（チャイム）／Q 番号 ★ 配点／その下に ask pic o（選択肢）ans key why j（○×）tip warn ex lead"""
import json, re, sys
def conv(path):
    units, u, q = {}, None, None
    for n, raw in enumerate(open(path, encoding="utf-8"), 1):
        s = raw.strip()
        if not s: continue
        k, _, v = s.partition(" ")
        try:
            if k[0] == "@":
                u = units[k[1:]] = {"lines": [], "qs": []}; q = None
                if v: u["from"] = "auto" if v == "from=auto" else float(v.split("=")[1])
            elif k == "lead": u["lead"] = v
            elif k == "L":
                sp, ch, ja = [x.strip() for x in v.split(" = ")]
                assert all(len(c.split("|")) == 3 and c.split("|")[0] in "svoac" for c in ch.split(" / ")), ch
                u["lines"].append(["" if sp == "-" else sp, ch, ja])
            elif k == "C": u["lines"].append([v, f"c|（チャイム）|（{v}の返事）", ""])
            elif k == "Q":
                *no, st, pt = v.split(); q = {"no": " ".join(no), "star": int(st), "pt": int(pt)}; u["qs"].append(q)
                if pt == "0": del q["pt"]
            elif k == "ans": q["ans"], q["anst"] = v.split(" = ")
            elif k == "key": q["key"] = [[a.rsplit(":", 1)[0], int(a.rsplit(":", 1)[1])] if ":" in a else [list(units)[-1], int(a)] for a in v.split()]
            elif k == "o": q.setdefault("opts", []).append(v.split(" ", 1))
            elif k == "j":
                a, t, ok, why = re.match(r"(\S+) (.+?) ([○×]) (.+)", v).groups(); q.setdefault("jdg", []).append([a, t, ok, why])
            elif k == "ex": q.setdefault("extra", []).append(v)
            elif k in ("ask", "pic", "why", "tip", "warn"): q[k] = v.replace("\\n", "\n")
            else: raise ValueError("知らない行")
        except Exception as e: raise SystemExit(f"{path}:{n}: {e!r} {s[:80]}")
    for name, x in units.items():
        for q in x["qs"]:
            for f in ("ask", "ans", "key", "why"): assert f in q, (path, name, q["no"], f)
            for a, i in q["key"]: assert i < len(units[a]["lines"]), (path, name, q["no"], a, i)
            if "jdg" in q:
                ok = [j[0] for j in q["jdg"] if j[2] == "○"]; assert ok == [q["ans"]], (path, name, q["no"], ok, q["ans"])
            if "opts" in q: assert len(q["opts"]) == len(q["jdg"]), (path, name, q["no"])
    json.dump({"units": units}, open(path.replace("/src/", "/").replace(".txt", ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for p in sys.argv[1:]: conv(p)
