// 元の音声から、サイトに置く音声（64kbps・モノラル）と一覧を作る。ffmpeg が必要。
// 使い方: node scripts/build-audio.mjs <出力フォルダ> <元の音声フォルダ>...
//   元の音声の名前は <年度>_no<回>.mp3。第6回は2022年度までを載せる（2023年度からは載せない）。
//   出力: <年度>/<回>/full.mp3 と <年度>/<回>/q/<番号>.mp3、app/rounds.json
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { CUTS } from "./cuts.mjs";

const run = promisify(execFile);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [out, ...sources] = process.argv.slice(2);
const LEAD = 0.3; // 声の前に残す間
const TAIL = 0.5; // 声の後に残す間
// 左右は同じ音なので平均にする。-ac 1 だけだと音が大きくなって割れる
const MONO = "pan=mono|c0=0.5*c0+0.5*c1";
const ENCODE = ["-map_metadata", "-1", "-vn", "-ar", "44100", "-b:a", "64k"];

const found = new Map();
for (const dir of sources) {
  for (const name of readdirSync(dir)) {
    const m = /^(\d{4})_no([1-6])\.mp3$/.exec(name);
    if (m && !(+m[2] === 6 && +m[1] > 2022)) found.set(`${m[1]}_no${m[2]}`, { year: +m[1], no: +m[2], source: join(dir, name) });
  }
}

const rounds = [...found.values()].sort((a, b) => a.year - b.year || a.no - b.no);
const jobs = [];
for (const round of rounds) {
  const dir = join(out, `${round.year}`, `${round.no}`);
  mkdirSync(join(dir, "q"), { recursive: true });
  const cuts = CUTS[`${round.year}_no${round.no}`] ?? [];
  jobs.push({ file: join(dir, "full.mp3"), args: ["-i", round.source, "-af", MONO] });
  round.questions = cuts.map(([id, label, from, to]) => {
    const start = from - LEAD;
    const seconds = to + TAIL - start;
    const fade = `afade=t=in:d=0.05,afade=t=out:st=${(seconds - 0.1).toFixed(3)}:d=0.1`;
    jobs.push({
      file: join(dir, "q", `${id}.mp3`),
      args: ["-ss", start.toFixed(3), "-t", seconds.toFixed(3), "-i", round.source, "-af", `${MONO},${fade}`],
    });
    return { id, label, seconds: Math.floor(seconds) };
  });
}

// 作りずみの物は飛ばす。切れ目を直したときは、その回の出力を消してから動かす
const todo = jobs.filter((j) => !existsSync(j.file));
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let job; (job = todo.shift()); ) await run("ffmpeg", ["-v", "error", "-y", ...job.args, ...ENCODE, job.file]);
}));

writeFileSync(
  join(ROOT, "app/rounds.json"),
  JSON.stringify(rounds.map(({ year, no, questions }) => ({ year, no, questions })), null, 1) + "\n",
);
console.log(`${rounds.length}回・音声${jobs.length}本`);
