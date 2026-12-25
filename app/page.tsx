"use client";
import React, { useState } from "react";
import data from "./audioIndex.json";
import questionData from "./questionIndex.json";
import { BASE_PATH, Group, Hero, MoveRow, PlayerCard, SiteHeader, SourceRow } from "./ui";
import { useAudioPlayer } from "./useAudioPlayer";

// ============================
// DouConMonLis（道コン問リス）
// 年度×第n回のmp3を再生
// ============================

type Item = { year: number; no: number; file: string };
const items = (data as Item[]).sort((a, b) => a.year - b.year || a.no - b.no);
const years = Array.from(new Set(items.map((i) => i.year))).sort((a, b) => b - a); // 新しい年が上
const nosOf = (year: number) => items.filter((i) => i.year === year).map((i) => i.no);

type Question = { id: string; label: string; file: string; seconds: number };
const questionIndex = questionData as Record<string, Question[]>;
const questionsOf = (year: number, no: number) => questionIndex[`${year}_no${no}`] ?? [];

const FULL = "full"; // 1回分を通しで
const FULL_LABEL = "1回分を 通しで 聞く";

function fullSrc(year: number, no: number) {
  return BASE_PATH + (items.find((x) => x.year === year && x.no === no)?.file ?? "");
}

export default function App() {
  const [screen, setScreen] = useState<"top" | "player">("top");
  const [round, setRound] = useState<{ year: number; no: number } | null>(null); // 最後に開いた回
  const [selected, setSelected] = useState(FULL);
  const player = useAudioPlayer();

  const open = (year: number, no: number) => {
    player.load(fullSrc(year, no));
    setSelected(FULL);
    setRound({ year, no });
    setScreen("player");
    window.scrollTo(0, 0);
  };

  const goTop = () => {
    player.stop();
    setScreen("top");
    window.scrollTo(0, 0);
  };

  return (
    <>
      <SiteHeader name="道コン問リス" onHome={goTop} />
      {/* 音声は1つだけ。画面を切り替えても使い回す */}
      <audio {...player.audioProps} />
      <main>
        {screen === "top" || !round ? (
          <>
            <Hero small="道コン過去問 英語リスニング" title="年度と 回を えらぶ" />
            {years.map((y) => (
              <Group key={y} title={`${y}年`} count={`${nosOf(y).length}回`} grid="n6">
                {nosOf(y).map((n) => (
                  <button
                    type="button" key={n} className="qb"
                    aria-pressed={round?.year === y && round.no === n}
                    onClick={() => open(y, n)}
                  >
                    第{n}回
                    {questionsOf(y, n).length > 0 && <small>問題ごと</small>}
                  </button>
                ))}
              </Group>
            ))}
          </>
        ) : (
          <PlayerScreen
            {...round}
            player={player}
            selected={selected}
            setSelected={setSelected}
            onNext={() => {
              const next = nextRound(round.year, round.no);
              open(next.year, next.no);
            }}
            onTop={goTop}
          />
        )}
      </main>
    </>
  );
}

/** 次の「回」。なければ次の年の最初の回。最後まで行ったら最初の年へ */
function nextRound(year: number, no: number) {
  const later = nosOf(year).find((n) => n > no);
  if (later !== undefined) return { year, no: later };
  const nextYear = years[years.indexOf(year) - 1] ?? years[years.length - 1];
  return { year: nextYear, no: nosOf(nextYear)[0] };
}

function PlayerScreen({ year, no, player, selected, setSelected, onNext, onTop }: {
  year: number; no: number; player: ReturnType<typeof useAudioPlayer>;
  selected: string; setSelected: (id: string) => void; onNext: () => void; onTop: () => void;
}) {
  const questions = questionsOf(year, no);
  const current = questions.find((q) => q.id === selected);

  // 選んでいる物をもう一度押すと、止める・続きから鳴らす
  const select = (id: string) => {
    if (id === selected) {
      if (player.status === "error") player.retry();
      else player.toggle();
      return;
    }
    const question = questions.find((q) => q.id === id);
    setSelected(id);
    player.load(question ? BASE_PATH + question.file : fullSrc(year, no), true);
  };

  return (
    <>
      <PlayerCard
        player={player} skips={[3, 10]}
        no={`${year}年 第${no}回`} title={current?.label ?? "1回分を 通しで"}
      />
      {questions.length > 0 && (
        <Group title="問題ごとに 聞く" count="おすと すぐ 鳴ります" grid="n2">
          <SourceRow label={FULL_LABEL} active={selected === FULL} status={player.status} onClick={() => select(FULL)} />
          {questions.map((q) => (
            <SourceRow
              key={q.id} label={q.label} seconds={q.seconds}
              active={selected === q.id} status={player.status} onClick={() => select(q.id)}
            />
          ))}
        </Group>
      )}
      <MoveRow onTop={onTop} onNext={onNext} next="つぎの 回" />
    </>
  );
}
