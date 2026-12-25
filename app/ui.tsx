"use client";
import React from "react";
import type { Player, PlayerStatus } from "./useAudioPlayer";

// 2つのリスニングサイト（道コン問リス・リスニング10番勝負）で共通の画面部品。
// 形とクラス名は、解説系アーティファクトの UI基盤（kui）に合わせている。

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function SiteHeader({ name, onHome }: { name: string; onHome: () => void }) {
  return (
    <header>
      <button type="button" className="home" onClick={onHome} aria-label="トップへ">
        {/* eslint-disable-next-line @next/next/no-img-element -- 静的に書き出すので、そのまま置く */}
        <img src={`${BASE_PATH}/kui/logo.png`} alt="学習空間" />
      </button>
      <span className="cr">{name}</span>
    </header>
  );
}

export function Hero({ small, title }: { small: string; title: string }) {
  return (
    <div className="hero">
      <span className="rd">{small}</span>
      <h1>{title}</h1>
    </div>
  );
}

export function Group({ title, count, grid, children }: { title: string; count?: string; grid: string; children: React.ReactNode }) {
  return (
    <section className="tgrp">
      <div className="tgh">
        <h2>{title}</h2>
        {count && <span className="gn">{count}</span>}
      </div>
      <div className={`qgrid ${grid}`}>{children}</div>
    </section>
  );
}

export function MoveRow({ onTop, onNext, next }: { onTop: () => void; onNext: () => void; next: string }) {
  return (
    <div className="mrow">
      <button type="button" onClick={onTop}>↑ 回を えらびなおす</button>
      <button type="button" onClick={onNext}>{next} ▶</button>
    </div>
  );
}

/** 再生カード。ボタンの絵は、実際に鳴っているかどうかに合わせる */
export function PlayerCard({ player, no, title, skips }: { player: Player; no: string; title: string; skips: number[] }) {
  const { status, slow, rate, setRate, time, duration, toggle, retry, seekTo, seekBy } = player;
  const label = status === "playing" ? "一時停止" : status === "loading" ? "読み込み中" : "再生";
  return (
    <section className="dcard">
      <div className="dhead">
        <span className="no">{no}</span>
        <h1>{title}</h1>
      </div>
      <div className="prob lpui">
        <div className="lrow">
          <button type="button" className="lpl" aria-label={label} onClick={status === "error" ? retry : toggle}>
            <PlayIcon status={status} size={30} />
          </button>
          <input
            type="range" className="lrg" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)}
            disabled={!duration} aria-label="再生位置" aria-valuetext={formatTime(time)}
            onChange={(e) => seekTo(parseFloat(e.target.value))}
          />
          <span className="ltm">{formatTime(time)} / {duration ? formatTime(duration) : "--:--"}</span>
        </div>

        <Say status={status} slow={slow} retry={retry} />

        <div className="lsk">
          <button type="button" onClick={() => seekTo(0)}>最初へ</button>
          <button type="button" onClick={() => seekBy(-3)}>3秒前</button>
          {skips.map((s) => (
            <button type="button" key={s} onClick={() => seekBy(s)}>{s}秒後</button>
          ))}
        </div>

        <div className="lsp">
          <button type="button" onClick={() => setRate((r) => Math.max(0.5, +(r - 0.1).toFixed(2)))}>遅く</button>
          <input
            type="range" className="lrg" min={0.5} max={1.5} step={0.05} value={rate}
            aria-label="速さ" aria-valuetext={`${formatRate(rate)}倍`}
            onChange={(e) => setRate(parseFloat(e.target.value))}
          />
          <output>{formatRate(rate)}倍</output>
          <button type="button" onClick={() => setRate((r) => Math.min(1.5, +(r + 0.1).toFixed(2)))}>速く</button>
        </div>
      </div>
    </section>
  );
}

function Say({ status, slow, retry }: { status: PlayerStatus; slow: boolean; retry: () => void }) {
  const failed = status === "error";
  const text = failed
    ? "音声を再生できませんでした。電波を確かめて、もう一度試してください。"
    : status === "loading"
      ? slow ? "読み込みに時間がかかっています。電波を確かめてください。" : "音声を読み込んでいます…"
      : status === "playing" ? "再生しています" : "▶を おすと 再生します";
  const again = failed || (status === "loading" && slow);
  return (
    <div role="status" className={again ? "say ng" : "say"}>
      <span>{text}</span>
      {again && <button type="button" onClick={retry}>もう一度試す</button>}
    </div>
  );
}

/** 「問題ごとに聞く」の1行 */
export function SourceRow({ label, seconds, active, status, onClick }: {
  label: string; seconds?: number; active: boolean; status: PlayerStatus; onClick: () => void;
}) {
  return (
    <button type="button" className="qb row" aria-pressed={active} onClick={onClick}>
      <i><PlayIcon status={active ? status : "stopped"} size={20} /></i>
      <span>{label}</span>
      {seconds !== undefined && <small>{formatTime(seconds)}</small>}
    </button>
  );
}

function PlayIcon({ status, size }: { status: PlayerStatus; size: number }) {
  if (status === "loading") return <span className="spin" aria-hidden />;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d={status === "playing" ? "M7 5h4v14H7zm6 0h4v14h-4z" : "M8 5v14l11-7z"} fill="currentColor" />
    </svg>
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
