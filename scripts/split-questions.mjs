// 1回分の音声を、問題ごとの mp3（64kbps・モノラル）に分ける。
// 使い方: node scripts/split-questions.mjs   （ffmpeg が必要）
// 切れ目を足すときは CUTS に回を足す。時刻（秒）は声が始まる所と終わる所。
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LEAD = 0.3; // 声の前に残す間
const TAIL = 0.5; // 声の後に残す間

const CUTS = {
  "2019_no1": [
    ["1-1", "問1 No.1", 51.98, 93.73],
    ["1-2", "問1 No.2", 97.83, 172.07],
    ["1-3", "問1 No.3", 176.18, 256.26],
    ["2-1", "問2 No.1", 294.81, 323.41],
    ["2-2", "問2 No.2", 327.88, 359.88],
    ["2-3", "問2 No.3", 364.3, 413.09],
    ["3", "問3 No.1〜3（英文は共通）", 446.88, 627.89],
  ],
};

const index = {};
for (const [round, cuts] of Object.entries(CUTS)) {
  const dir = join(ROOT, "public/audio/q", round);
  mkdirSync(dir, { recursive: true });
  index[round] = cuts.map(([id, label, from, to]) => {
    const start = from - LEAD;
    const seconds = to + TAIL - start;
    const fade = `afade=t=in:d=0.05,afade=t=out:st=${(seconds - 0.1).toFixed(3)}:d=0.1`;
    execFileSync("ffmpeg", [
      "-v", "error", "-y",
      "-ss", start.toFixed(3), "-t", seconds.toFixed(3),
      "-i", join(ROOT, "public/audio", `${round}.mp3`),
      "-af", fade, "-map_metadata", "-1", "-vn",
      "-ac", "1", "-ar", "44100", "-b:a", "64k",
      join(dir, `${id}.mp3`),
    ]);
    return { id, label, file: `/audio/q/${round}/${id}.mp3`, seconds: Math.floor(seconds) };
  });
}
writeFileSync(join(ROOT, "app/questionIndex.json"), JSON.stringify(index, null, 2) + "\n");
