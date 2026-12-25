import type { Metadata } from "next";
import { rounds } from "../../rounds";
import { SiteHeader } from "../../ui";
import { PlayerScreen } from "./PlayerScreen";

type Props = { params: Promise<{ year: string; no: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => rounds.map((r) => ({ year: `${r.year}`, no: `${r.no}` }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { year, no } = await params;
  return { title: `${year}年度 第${no}回｜道コン問リス` };
}

export default async function RoundPage({ params }: Props) {
  const { year, no } = await params;
  const round = rounds.find((r) => `${r.year}` === year && `${r.no}` === no)!;
  return (
    <>
      <SiteHeader name="道コン問リス" />
      <main>
        <PlayerScreen round={round} />
      </main>
    </>
  );
}
