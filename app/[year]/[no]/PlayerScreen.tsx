"use client";
import { useState } from "react";
import { fullSrc, nextRound, questionSrc, roundPath, type Round } from "../../rounds";
import { Group, MoveRow, PlayerCard, SourceRow } from "../../ui";
import { useAudioPlayer } from "../../useAudioPlayer";

const FULL = "full"; // 1回分を通しで

export function PlayerScreen({ round }: { round: Round }) {
  const player = useAudioPlayer(fullSrc(round));
  const [selected, setSelected] = useState(FULL);
  const { year, no, questions } = round;
  const current = questions.find((q) => q.id === selected);

  // 選んでいる物をもう一度押すと、止める・続きから鳴らす
  const select = (id: string) => {
    if (id === selected) {
      if (player.status === "error") player.retry();
      else player.toggle();
      return;
    }
    setSelected(id);
    player.load(id === FULL ? fullSrc(round) : questionSrc(round, id), true);
  };

  return (
    <>
      <audio {...player.audioProps} />
      <PlayerCard
        player={player} skips={[3, 10]}
        no={`${year}年度 第${no}回`} title={current?.label ?? "1回分を 通しで"}
      />
      {questions.length > 0 && (
        <Group title="問題ごとに 聞く" count="おすと すぐ 鳴ります" grid="n2">
          <SourceRow label="1回分を 通しで 聞く" active={selected === FULL} status={player.status} onClick={() => select(FULL)} />
          {questions.map((q) => (
            <SourceRow
              key={q.id} label={q.label} seconds={q.seconds}
              active={selected === q.id} status={player.status} onClick={() => select(q.id)}
            />
          ))}
        </Group>
      )}
      <MoveRow top="/" next={roundPath(nextRound(round))} />
    </>
  );
}
