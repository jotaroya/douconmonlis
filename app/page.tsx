"use client";
import React, { useState } from "react";
import data from "./audioIndex.json";
import questionData from "./questionIndex.json";
import { useAudioPlayer, type Player, type PlayerStatus } from "./useAudioPlayer";

// ============================
// DouConMonLis（道コン問リス）
// 年度×第n回のmp3を再生
// ============================

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const FULL = "full"; // 1回分を通しで

type Question = { id: string; label: string; file: string; seconds: number };
const questionIndex = questionData as Record<string, Question[]>;

type Item = { year: number; no: number; file: string };
const items = (data as Item[]).sort((a, b) => a.year - b.year || a.no - b.no);

function fullSrc(year: number, no: number) {
  return BASE_PATH + (items.find((x) => x.year === year && x.no === no)?.file ?? "");
}

function Btn(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "outline" | "ghost" }
) {
  const { className = "", variant = "outline", ...rest } = props;
  const base =
    "px-3 py-2 rounded-2xl text-sm transition shadow-[0_1px_0_rgba(0,0,0,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-300";
  const style =
    variant === "solid"
      ? "bg-indigo-600 text-white hover:bg-indigo-500"
      : variant === "ghost"
      ? "hover:bg-neutral-100"
      : "bg-white border border-neutral-300 hover:bg-neutral-50";
  return <button className={`${base} ${style} ${className}`} {...rest} />;
}

export default function App() {
  const years = Array.from(new Set(items.map((i) => i.year))).sort((a, b) => b - a); // 新しい年が上
  const [screen, setScreen] = useState<"top" | "player">("top");
  const [year, setYear] = useState(years[0]);
  const [no, setNo] = useState(items.filter(i => i.year===years[0])[0]?.no ?? 1);

  const [selected, setSelected] = useState(FULL);
  const questions = questionIndex[`${year}_no${no}`] ?? [];
  const player = useAudioPlayer();

  // 通し／問題ごとのボタン。選んでいる物をもう一度押すと、止める・続きから鳴らす
  const selectSource = (id: string) => {
    if (id === selected) {
      if (player.status === "error") player.retry();
      else player.toggle();
      return;
    }
    const question = questions.find((q) => q.id === id);
    setSelected(id);
    player.load(question ? BASE_PATH + question.file : fullSrc(year, no), true);
  };

  const open = (y: number, n: number) => {
    player.load(fullSrc(y, n));
    setSelected(FULL);
    setYear(y);
    setNo(n);
    setScreen("player");
  };

  const gotoNext = () => {
    // 次の「回」。なければ次の年の最小no。最後まで行ったら最初へ。
    const yearNos = items.filter(i => i.year === year).map(i => i.no).sort((a,b)=>a-b);
    const pos = yearNos.indexOf(no);
    if (pos >= 0 && pos < yearNos.length - 1) {
      open(year, yearNos[pos + 1]);
      return;
    }
    // 次の年へ
    const yearIdx = years.indexOf(year);
    const nextYear = yearIdx > 0 ? years[yearIdx - 1] : years[years.length - 1];
    const nextNo = items.filter(i => i.year === nextYear).map(i => i.no).sort((a,b)=>a-b)[0];
    open(nextYear, nextNo);
  };

  return (
    <main className="min-h-dvh bg-gradient-to-b from-neutral-50 to-white text-neutral-900 px-4 sm:px-6 lg:px-8 py-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-600/90 text-white grid place-items-center font-bold shadow">L</div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">道コン問リス</h1>
          </div>
          <p className="mt-2 text-sm text-neutral-600">年度と「第◯回」を選んで再生。3秒スキップ・速度調整に対応。</p>
        </header>

        <audio {...player.audioProps} />

        {screen === "top" ? (
          <TopScreen
            years={years}
            year={year}
            no={no}
            onSelect={open}
          />
        ) : (
          <PlayerScreen
            year={year}
            no={no}
            player={player}
            questions={questions}
            selected={selected}
            onSelectSource={selectSource}
            onNext={gotoNext}
            onTop={() => { player.stop(); setScreen("top"); }}
          />
        )}
      </div>
    </main>
  );
}

function TopScreen({
  years, year, no, onSelect,
}: {
  years: number[]; year: number; no: number; onSelect: (y: number, n: number) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white/90 backdrop-blur shadow p-4">
        <p className="text-sm text-neutral-600">再生する音源を選んでください（年度 → 第何回）。</p>
      </div>

      <div className="space-y-4">
        {years.map((y) => {
          const nos = items.filter(i => i.year === y).map(i => i.no).sort((a,b)=>a-b);
          return (
            <section key={y} className="rounded-2xl bg-white shadow p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold">{y}年</h2>
                <span className="text-xs text-neutral-500">{nos.length}本</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {nos.map((n) => {
                  const selected = year === y && no === n;
                  return (
                    <Btn key={n} variant={selected ? "solid" : "outline"} onClick={() => onSelect(y, n)}>
                      第{n}回
                    </Btn>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function PlayerScreen({
  year, no, player, questions, selected, onSelectSource, onNext, onTop,
}: {
  year: number; no: number; player: Player; questions: Question[]; selected: string;
  onSelectSource: (id: string) => void; onNext: () => void; onTop: () => void;
}) {
  const current = questions.find((q) => q.id === selected);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Btn onClick={onTop}><span className="mr-1">🏠</span>トップへ</Btn>
        <div className="text-sm text-neutral-600">{year}年 ／ 第{no}回</div>
        <Btn onClick={onNext}>次の音源へ →</Btn>
      </div>

      <PlayerCard
        player={player}
        title={questions.length > 0 ? (current?.label ?? "1回分を通しで") : undefined}
        skips={[3, 10]}
      />

      {questions.length > 0 && (
        <section className="rounded-2xl bg-white shadow p-4">
          <h2 className="text-lg font-semibold">問題ごとに聞く</h2>
          <p className="mt-1 mb-3 text-sm text-neutral-600">押すと、その問題だけが鳴ります。</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <SourceButton label="1回分を通しで" active={selected === FULL} status={player.status} onClick={() => onSelectSource(FULL)} />
            {questions.map((q) => (
              <SourceButton
                key={q.id} label={q.label} seconds={q.seconds}
                active={selected === q.id} status={player.status} onClick={() => onSelectSource(q.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SourceButton({
  label, seconds, active, status, onClick,
}: {
  label: string; seconds?: number; active: boolean; status: PlayerStatus; onClick: () => void;
}) {
  const mark = active && status === "playing" ? "⏸" : active && status === "loading" ? "…" : "▶";
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-3 rounded-2xl border px-3 py-3 text-left text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 ${
        active ? "border-indigo-600 bg-indigo-50" : "border-neutral-300 bg-white hover:bg-neutral-50"
      }`}
    >
      <span aria-hidden className="w-5 text-center text-indigo-600">{mark}</span>
      <span className="flex-1">{label}</span>
      {seconds !== undefined && <span className="text-xs text-neutral-500">{formatTime(seconds)}</span>}
    </button>
  );
}

/** 再生カード。ボタンの文字は、実際に鳴っているかどうかに合わせる */
function PlayerCard({ player, title, skips }: { player: Player; title?: string; skips: number[] }) {
  const { status, slow, rate, setRate, time, duration, toggle, retry, seekTo, seekBy } = player;
  const label = status === "playing" ? "一時停止" : status === "loading" ? "読み込み中…" : "再生";
  return (
    <div className="rounded-2xl bg-white shadow p-5">
      {title && <div className="font-semibold">{title}</div>}

      <div className="mt-4 h-3 w-full rounded-full bg-neutral-200 overflow-hidden">
        <div className="h-full bg-emerald-500" style={{ width: `${duration ? (time / duration) * 100 : 0}%` }} />
      </div>
      <div className="mt-2 text-xs text-neutral-500">
        {formatTime(time)} ／ 長さ {duration ? formatTime(duration) : "--:--"}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn onClick={() => seekBy(-3)}>3秒前</Btn>
        <Btn onClick={status === "error" ? retry : toggle} variant="solid" className="min-w-28">
          {label}
        </Btn>
        {skips.map((s) => (
          <Btn key={s} onClick={() => seekBy(s)}>{s}秒後</Btn>
        ))}
        <Btn onClick={() => seekTo(0)}>音声最初へ</Btn>
      </div>

      <div role="status">
        {status === "loading" && (
          <Notice action={slow ? retry : undefined}>
            {slow ? "読み込みに時間がかかっています。電波を確かめてください。" : "音声を読み込んでいます…"}
          </Notice>
        )}
        {status === "error" && (
          <Notice error action={retry}>音声を再生できませんでした。電波を確かめて、もう一度試してください。</Notice>
        )}
      </div>

      <div className="mt-6">
        <div className="text-center text-sm mb-2">{formatRate(rate)}倍</div>
        <div className="flex items-center gap-3">
          <Btn onClick={() => setRate((r) => Math.max(0.5, +(r - 0.1).toFixed(2)))}>遅</Btn>
          <input
            type="range" min={0.5} max={1.5} step={0.05} value={rate} aria-label="速さ"
            onChange={(e) => setRate(parseFloat(e.target.value))}
            className="flex-1 min-w-0 accent-black"
          />
          <Btn onClick={() => setRate((r) => Math.min(1.5, +(r + 0.1).toFixed(2)))}>速</Btn>
        </div>
      </div>
    </div>
  );
}

function Notice({ children, action, error }: { children: React.ReactNode; action?: () => void; error?: boolean }) {
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl px-3 py-2 text-sm ${error ? "bg-red-50 text-red-800" : "bg-neutral-100 text-neutral-700"}`}>
      <span>{children}</span>
      {action && <Btn onClick={action}>もう一度試す</Btn>}
    </div>
  );
}

/** 0.6 → "0.6"、0.65 → "0.65" */
function formatRate(rate: number) {
  return rate.toFixed(2).replace(/0$/, "");
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
