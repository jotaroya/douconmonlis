"use client";
import { Fragment, useState } from "react";
import { KaisetsuPanel, useKaisetsu } from "../../Kaisetsu";
import kaisetsuIndex from "../../kaisetsuIndex.json";
import { fullSrc, nextRound, questionSrc, roundPath, type Round } from "../../rounds";
import { Group, MoveRow, PlayerCard, SourceRow } from "../../ui";
import { useAudioPlayer } from "../../useAudioPlayer";

const FULL = "full"; // 1回分を通しで

export function PlayerScreen({ round }: { round: Round }) {
  const player = useAudioPlayer(fullSrc(round));
  const [selected, setSelected] = useState(FULL);
  const { year, no, questions } = round;
  const ksKey = `${year}-${no}`;
  const ks = useKaisetsu(kaisetsuIndex.includes(ksKey) ? ksKey : null);
  const [opened, setOpened] = useState<string | null>(null); // 解説を開いている問題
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

  const playLine = (id: string, [from, to]: [number, number]) => {
    setSelected(id);
    player.playSpan(questionSrc(round, id), from, to);
  };

  return (
    <>
      <audio {...player.audioProps} />
      <PlayerCard
        player={player} skips={[3, 10]}
        no={`${year}年度 第${no}回`} title={current?.label ?? "1回分を 通しで"}
      />
      {questions.length > 0 && (
        <Group title={ks ? "問題ごとに 聞く・解説" : "問題ごとに 聞く"} count="おすと すぐ 鳴ります" grid="n2">
          <SourceRow label="1回分を 通しで 聞く" active={selected === FULL} status={player.status} onClick={() => select(FULL)} />
          {questions.map((q) => {
            const row = (
              <SourceRow
                key={q.id} label={q.label} seconds={q.seconds}
                active={selected === q.id} status={player.status} onClick={() => select(q.id)}
              />
            );
            if (!ks?.units[q.id]) return row;
            const open = opened === q.id;
            return (
              <Fragment key={q.id}>
                <div className="krow">
                  {row}
                  <button type="button" className="kbtn" aria-expanded={open} aria-label={`${q.label} の解説`} onClick={() => setOpened(open ? null : q.id)}>解説</button>
                </div>
                {open && (
                  <KaisetsuPanel
                    data={ks} unitId={q.id} picBase={`/kaisetsu/pic/${ksKey}`} flagBase={ksKey}
                    now={{ unit: selected, time: player.time, playing: player.status === "playing" }}
                    playLine={playLine} onClose={() => setOpened(null)}
                  />
                )}
              </Fragment>
            );
          })}
        </Group>
      )}
      <MoveRow top="/" next={roundPath(nextRound(round))} />
    </>
  );
}
