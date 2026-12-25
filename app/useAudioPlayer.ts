"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type PlayerStatus = "stopped" | "loading" | "playing" | "error";

/** 読み込みがこの秒数を超えたら「時間がかかっています」と知らせる */
const SLOW_MS = 10_000;

/**
 * 1つの <audio> を使い回すプレーヤー。
 * 表示用の状態は、押した回数ではなく <audio> の実際の状態から決める。
 */
export function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeAt = useRef(0);
  const [status, setStatus] = useState<PlayerStatus>("stopped");
  const [slow, setSlow] = useState(false);
  const [rate, setRate] = useState(1);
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
      a.currentTime = Math.max(0, Math.min(a.duration || Infinity, sec));
      sync();
    },
    [sync],
  );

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

  return { audioProps, status, slow, rate, setRate, time, duration, load, stop, toggle, retry, seekTo, seekBy };
}

export type Player = ReturnType<typeof useAudioPlayer>;
