"use client";
import React, { useEffect, useState } from "react";

// 「解説」の画面。道コン問リスとリスニング10番勝負で同じファイルを使う（中身は public/kaisetsu/<回>.json）。
// 決まり：答え・英文は、おすまで見せない。表示の切り替え（カラー／黒 単語／黒 短め）で
// 選んだ表示は、次の問題・次の回でも使う（localStorage の kui-kmode）。

type Chunk = [role: string, en: string, ja: string];
type Line = { sp: string; ch: Chunk[]; ja: string; t: [number, number][] };
type Q = {
  no: string; star: number; pt?: number; ask: string; pic?: string; opts?: [string, string][];
  ans: string; anst: string; key: [string, number][]; why: string;
  jdg?: [string, string, string, string][]; extra?: string[]; warn?: string; tip?: string;
};
type Unit = { lead?: string; lines: Line[]; qs: Q[] };
export type KaisetsuData = { units: Record<string, Unit> };

/** その回の解説を読む。無い回は null のまま */
export function useKaisetsu(key: string | null, base = "") {
  const [state, setState] = useState<{ key: string; data: KaisetsuData } | null>(null);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetch(`${base}/kaisetsu/${key}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (alive && data) setState({ key, data }); })
      .catch(() => {}); // 解説が読めなくても、音声は聞ける
    return () => { alive = false; };
  }, [key, base]);
  return state && state.key === key ? state.data : null;
}

const MODES = [["col", "カラー"], ["wd", "黒 単語"], ["st", "黒 短め"]] as const;
type Mode = (typeof MODES)[number][0];
const MODE_KEY = "kui-kmode";
const ROLES = [["s", "主語"], ["v", "動詞"], ["o", "もの・こと"], ["a", "いつ・どこ"], ["c", "つなぎ"]];

const storage = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 覚えられなくても使える */ } },
};

type Now = { unit: string; time: number; playing: boolean };
type PlayLine = (unit: string, span: [number, number]) => void;

export function KaisetsuPanel({ data, unitId, picBase, now, playLine, onClose }: {
  data: KaisetsuData; unitId: string; picBase: string; now: Now; playLine: PlayLine; onClose: () => void;
}) {
  const unit = data.units[unitId];
  return (
    <section className="ks" aria-label="解説">
      {unit.lead && <p className="ks-lead">{unit.lead}</p>}
      {unit.qs.map((q) => (
        <Question key={q.no} q={q} data={data} picBase={picBase} now={now} playLine={playLine} />
      ))}
      <Script unit={unit} unitId={unitId} now={now} playLine={playLine} />
      {unit.qs.length > 0 && <p className="ks-note">★は、AIが判定した難しさの目安です（10段階）。</p>}
      <button type="button" className="ks-close" onClick={onClose}>解説を とじる</button>
    </section>
  );
}

function Question({ q, data, picBase, now, playLine }: {
  q: Q; data: KaisetsuData; picBase: string; now: Now; playLine: PlayLine;
}) {
  const [open, setOpen] = useState(false);
  return (
    <article className="ks-q">
      <div className="ks-qh">
        <b className="ks-no">{q.no}</b>
        <span className="ks-star" aria-label={`難しさ ${q.star}`}>★{q.star}</span>
        {q.pt && <span className="ks-pt">{q.pt}点</span>}
      </div>
      <p className="ks-ask">{q.ask}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- 静的な書き出しなので、そのままの画像を使う */}
      {q.pic && <img className="ks-pic" src={`${picBase}/${q.pic}.png`} alt={`${q.no} の選択肢の絵`} />}
      {q.opts && <ul className="ks-opts">{q.opts.map(([s, t]) => <li key={s}><b>{s}</b><span>{t}</span></li>)}</ul>}
      <button type="button" className="ks-open" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "答え・解説を とじる" : "答え・解説を ひらく"}
      </button>
      {open && (
        <div className="ks-a">
          <div className="ks-ans"><i>答.</i><b>{q.ans}</b><span>{q.anst}</span></div>
          <h3>決め手の 英文</h3>
          {q.key.map(([u, i]) => (
            <Sentence key={`${u}-${i}`} line={data.units[u].lines[i]} unitId={u} mode="col" now={now} playLine={playLine} />
          ))}
          <p className="ks-why"><Rich t={q.why} /></p>
          {q.extra && <ul className="ks-extra">{q.extra.map((x) => <li key={x}>{x}</li>)}</ul>}
          {q.jdg && (
            <div className="ks-jdg">
              {q.jdg.map(([s, t, ok, why]) => (
                <div key={s} className={ok === "○" ? "ok" : ""}>
                  <b>{s}</b><p>{t}<small><Rich t={why} /></small></p><i>{ok}</i>
                </div>
              ))}
            </div>
          )}
          {q.warn && <p className="ks-warn"><b>まちがえやすい</b><Rich t={q.warn} /></p>}
          {q.tip && <p className="ks-tip"><b>聞き取りの コツ</b><Rich t={q.tip} /></p>}
        </div>
      )}
    </article>
  );
}

function Script({ unit, unitId, now, playLine }: { unit: Unit; unitId: string; now: Now; playLine: PlayLine }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(() => {
    let saved = storage.get(MODE_KEY);
    if (saved === "lg" || saved === "al") saved = "st"; // 前にあった「黒 長め」「全黒塗り」を選んだままの人
    return MODES.some(([m]) => m === saved) ? (saved as Mode) : "col";
  });
  const [all, setAll] = useState(0); // 「ぜんぶ見る・かくす」を押した回数。奇数なら全部見えている
  const pick = (m: Mode) => { storage.set(MODE_KEY, m); setMode(m); setAll(0); };
  return (
    <article className="ks-q ks-script">
      <button type="button" className="ks-open sub" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "放送の 英文を とじる" : "放送の 英文を ひらく"}
      </button>
      {open && (
        <>
          <div className="ks-modes" role="group" aria-label="英文の表示">
            {MODES.map(([m, name]) => (
              <button type="button" key={m} aria-pressed={mode === m} onClick={() => pick(m)}><ModeIcon mode={m} />{name}</button>
            ))}
          </div>
          {mode === "col" ? (
            <div className="ks-leg">{ROLES.map(([r, name]) => <span key={r} className={`r-${r}`}>{name}</span>)}</div>
          ) : (
            <div className="ks-hint">
              <span>▶で 1文ずつ 聞けます。黒い所を おすと 英語が 出ます。</span>
              <button type="button" onClick={() => setAll(all + 1)}>{all % 2 ? "ぜんぶ かくす" : "ぜんぶ 見る"}</button>
            </div>
          )}
          {unit.lines.map((l, i) => (
            // 表示を変えたとき・ぜんぶ見る/かくすのときは、1文ずつの開き具合を最初に戻す
            <Sentence key={`${i}-${mode}-${all}`} line={l} unitId={unitId} mode={mode} shown={all % 2 === 1} now={now} playLine={playLine}
              hideName={i > 0 && unit.lines[i - 1].sp === l.sp} />
          ))}
        </>
      )}
    </article>
  );
}

function Sentence({ line, unitId, mode, shown = false, hideName = false, now, playLine }: {
  line: Line; unitId: string; mode: Mode; shown?: boolean; hideName?: boolean; now: Now; playLine: PlayLine;
}) {
  const parts = mode === "wd" ? singles(line.ch) : line.ch.map((c) => c[1]);
  const [seen, setSeen] = useState<boolean[]>(() => parts.map(() => shown));
  const on = now.playing && now.unit === unitId && line.t.some(([a, b]) => now.time >= a && now.time < b);
  const done = mode === "col" || seen.every(Boolean);
  if (!line.t.length) return <div className="ks-s chime"><div className="ks-sb"><span className="ks-sp">{line.sp}</span>（チャイム）</div></div>;
  return (
    <div className={on ? "ks-s now" : "ks-s"}>
      <button type="button" className="ks-play" aria-label="この文を 聞く" onClick={() => playLine(unitId, line.t[0])}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
      </button>
      <div className="ks-sb">
        {line.sp && !hideName && <span className="ks-sp">{line.sp}</span>}
        {mode === "col" ? (
          <div className="ks-ch">
            {line.ch.map(([r, en, ja], i) => <span key={i} className={`r-${r}`}><b>{en}</b><small>{ja}</small></span>)}
          </div>
        ) : (
          <div className="ks-ch">
            {parts.map((p, i) => (
              <button type="button" key={i} className={`ks-m ${mode}${seen[i] ? " shown" : ""}`} aria-label={seen[i] ? p : "かくれている英語を 見る"}
                onClick={() => setSeen(seen.map((x, k) => (k === i ? !x : x)))}>
                {p.split(" ").map((w, k) => <React.Fragment key={k}>{k > 0 && " "}<span>{w}</span></React.Fragment>)}
              </button>
            ))}
          </div>
        )}
        {done && <p className="ks-ja">{line.ja}</p>}
      </div>
    </div>
  );
}

/** 「黒 単語」の区切り。I と 'm は I'm に戻し、記号だけの所は前の単語に付ける */
const singles = (ch: Chunk[]) =>
  ch.map((c) => c[1]).join(" ").replace(/ (?=['’])/g, "").replace(/ (?=[^\p{L}\p{N}\s]+(?: |$))/gu, "\u00a0").split(" ");

/** **太字** と改行だけ使える */
function Rich({ t }: { t: string }) {
  return <>{t.split("**").map((x, i) => (i % 2 ? <b key={i}>{x}</b> : <React.Fragment key={i}>{x}</React.Fragment>))}</>;
}

function ModeIcon({ mode }: { mode: Mode }) {
  if (mode === "col") return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path d="M12 12V3a9 9 0 0 1 9 9z" fill="#2f6fd6" /><path d="M12 12h9a9 9 0 0 1-9 9z" fill="#2e9a58" />
      <path d="M12 12v9a9 9 0 0 1-9-9z" fill="#d99a1c" /><path d="M12 12H3a9 9 0 0 1 9-9z" fill="#e0422f" />
    </svg>
  );
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden>
      {mode === "wd" && <path d="M2 9h5v6H2zm7 0h6v6H9zm8 0h5v6h-5z" />}
      {mode === "st" && <path d="M3 6h7v4H3zm11 0h7v4h-7zM3 14h7v4H3zm11 0h7v4h-7z" />}
    </svg>
  );
}
