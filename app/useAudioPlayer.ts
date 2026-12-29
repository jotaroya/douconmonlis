"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type PlayerStatus = "stopped" | "loading" | "playing" | "error";

/** 読み込みがこの秒数を超えたら「時間がかかっています」と知らせる */
const SLOW_MS = 10_000;

/** 選んだ速さは、次の回のページでも使う */
const RATE_KEY = "doulis_rate";

/**
 * 1つの <audio> を使い回すプレーヤー。
 * 表示用の状態は、押した回数ではなく <audio> の実際の状態から決める。
 */
export function useAudioPlayer(firstSrc: string) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeAt = useRef(0);
  const spanEnd = useRef(0); // 1文だけ鳴らすときの、止める所（0なら最後まで）
  const [status, setStatus] = useState<PlayerStatus>("stopped");
  const [slow, setSlow] = useState(false);
  const [rate, setRateState] = useState(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const sync = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (a.error) setStatus("error");
    else if (a.paused || a.ended) setStatus("stopped");
    else if (a.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) setStatus("loading");
    else setStatus("playing");
    setTime(a.currentTime);
    setDuration(Number.isFinite(a.duration) ? a.duration : 0);
  }, []);

  useEffect(() => {
    const saved = Number(sessionStorage.getItem(RATE_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 書き出したHTMLと食い違わないよう、表示後に読む
    if (saved >= 0.5 && saved <= 1.5) setRateState(saved);
    sync(); // 表示より先に読み込みが終わっている・失敗していることがある
  }, [sync]);

  const setRate = useCallback((change: number | ((r: number) => number)) => {
    setRateState((r) => {
      const next = typeof change === "function" ? change(r) : change;
      sessionStorage.setItem(RATE_KEY, String(next));
      return next;
    });
  }, []);

  // 新しい音声を読み込むと速さは defaultPlaybackRate に戻るので、両方に入れる
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.defaultPlaybackRate = rate;
    a.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [status]);

  const start = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    a.play().catch((e: DOMException) => {
      // 読み込み中に止めた・別の音声に変えたときの中断は、失敗ではない
      if (e.name === "AbortError") return;
      setStatus("error");
    });
    sync();
  }, [sync]);

  /** 今の音声を止めて入れ替える。play を付けると、そのまま鳴らす */
  const load = useCallback(
    (nextSrc: string, play = false) => {
      const a = audioRef.current;
      if (!a) return;
      a.pause();
      resumeAt.current = 0;
      spanEnd.current = 0;
      a.src = nextSrc;
      if (play) start();
      else sync();
    },
    [start, sync],
  );

  const stop = useCallback(() => {
    audioRef.current?.pause();
    sync();
  }, [sync]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    spanEnd.current = 0;
    if (a.paused || a.ended) start();
    else stop();
  }, [start, stop]);

  const retry = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    resumeAt.current = a.currentTime;
    a.load();
    start();
  }, [start]);

  const seekTo = useCallback(
    (sec: number) => {
      const a = audioRef.current;
      if (!a) return;
      spanEnd.current = 0;
      a.currentTime = Math.max(0, Math.min(a.duration || Infinity, sec));
      sync();
    },
    [sync],
  );

  /** src の from 秒から to 秒までだけを鳴らす */
  const playSpan = useCallback(
    (src: string, from: number, to: number) => {
      const a = audioRef.current;
      if (!a) return;
      if (a.src !== new URL(src, location.href).href) load(src);
      if (a.readyState >= HTMLMediaElement.HAVE_METADATA) a.currentTime = from;
      else resumeAt.current = from; // 読み込めたら、そこから始める
      spanEnd.current = to;
      start();
    },
    [load, start],
  );

  // timeupdate は0.25秒おきで、次の文の頭まで鳴ってしまうので、細かく見て止める
  useEffect(() => {
    if (status !== "playing") return;
    const timer = setInterval(() => {
      const a = audioRef.current;
      if (!a || !spanEnd.current || a.currentTime < spanEnd.current) return;
      spanEnd.current = 0;
      a.pause();
    }, 30);
    return () => clearInterval(timer);
  }, [status]);

  const seekBy = useCallback(
    (delta: number) => seekTo((audioRef.current?.currentTime ?? 0) + delta),
    [seekTo],
  );

  const onLoadedMetadata = useCallback(() => {
    const a = audioRef.current;
    if (a && resumeAt.current > 0) {
      a.currentTime = resumeAt.current;
      resumeAt.current = 0;
    }
    sync();
  }, [sync]);

  const audioProps = {
    ref: audioRef,
    src: firstSrc,
    preload: "metadata" as const,
    onLoadedMetadata,
    onPlay: sync,
    onPlaying: sync,
    onWaiting: sync,
    onCanPlay: sync,
    onPause: sync,
    onEnded: sync,
    onError: sync,
    onEmptied: sync,
    onTimeUpdate: sync,
  };

  return { audioProps, status, slow, rate, setRate, time, duration, load, stop, toggle, retry, seekTo, seekBy, playSpan };
}

export type Player = ReturnType<typeof useAudioPlayer>;
