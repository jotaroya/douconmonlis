import { Group, Hero, SiteHeader } from "./ui";
import { roundPath, rounds, years } from "./rounds";

// 道コン問リス：年度と回をえらぶ画面。回ごとのページは [year]/[no]
export default function Top() {
  return (
    <>
      <SiteHeader name="道コン問リス" />
      <main>
        <Hero small="道コン過去問 英語リスニング" title="年度と 回を えらぶ" />
        {years.map((year) => {
          const list = rounds.filter((r) => r.year === year);
          return (
            <Group key={year} title={`${year}年度`} count={`${list.length}回`} grid="n6">
              {list.map((r) => (
                // ページごと開き直して、音声を必ず止める（next/link は使わない）
                <a key={r.no} className="qb" href={roundPath(r)}>
                  <span>第{r.no}回</span>
                  {r.questions.length > 0 && <small>問題ごと</small>}
                </a>
              ))}
            </Group>
          );
        })}
      </main>
    </>
  );
}
