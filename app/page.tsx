import { Group, Hero, SiteHeader } from "./ui";
import { LOCKED_FROM, roundPath, rounds, years } from "./rounds";

// 道コン問リス：年度と回をえらぶ画面。回ごとのページは [year]/[no]
export default function Top() {
  return (
    <>
      <SiteHeader name="道コン問リス" />
      <main>
        <Hero small="道コン過去問 英語リスニング" title="年度と 回を えらぶ" />
        {years.map((year) => {
          const list = rounds.filter((r) => r.year === year);
          const locked = year >= LOCKED_FROM;
          return (
            <Group key={year} title={`${year}年度`} count={locked ? `${list.length}回・合言葉が いります` : `${list.length}回`} grid="n6">
              {list.map((r) => (
                // 合言葉の確認を通すため、ページごと開き直す（next/link は使わない）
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
