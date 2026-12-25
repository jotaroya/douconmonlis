import data from "./rounds.json";

export type Question = { id: string; label: string; seconds: number };
export type Round = { year: number; no: number; questions: Question[] };

export const rounds = data as Round[]; // 古い順
export const years = Array.from(new Set(rounds.map((r) => r.year))).sort((a, b) => b - a); // 新しい年が上

/** この年度から先は合言葉がいる。実際に止めるのは netlify/edge-functions/gate.ts */
export const LOCKED_FROM = 2025;

export const roundPath = (r: { year: number; no: number }) => `/${r.year}/${r.no}/`;
export const fullSrc = (r: Round) => `/audio/${r.year}/${r.no}/full.mp3`;
export const questionSrc = (r: Round, id: string) => `/audio/${r.year}/${r.no}/q/${id}.mp3`;

/** 次の「回」。最後まで行ったら最初の回へ */
export const nextRound = (r: Round) => rounds[(rounds.findIndex((x) => x.year === r.year && x.no === r.no) + 1) % rounds.length];
