// out/（next build の書き出し）と音声から、Netlify に送るフォルダを作る。
// 使い方: node scripts/pack-netlify.mjs <音声フォルダ> <出力フォルダ> [送りずみの一覧.json]
//   音声フォルダには、新しく送る音声だけあればよい（送りずみの一覧にある物は、今のサイトから取る）。
//   1つ 45MB までに分け、出力フォルダの 1/ 2/ … を順に送る。
//   一覧（audio-manifest.json）は最後に送った物を取っておき、次は [送りずみの一覧] に渡す。
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIMIT = 45e6;
const [audio, out, sentFile] = process.argv.slice(2);
const sent = sentFile ? JSON.parse(readFileSync(sentFile, "utf8")) : {};
const rounds = JSON.parse(readFileSync(join(ROOT, "app/rounds.json"), "utf8"));

const manifest = {};
const fresh = [];
for (const { year, no, questions } of rounds) {
  for (const name of ["full", ...questions.map((q) => `q/${q.id}`)]) {
    const rel = `${year}/${no}/${name}.mp3`;
    if (!existsSync(join(audio, rel)) && sent[`audio/${rel}`]) { manifest[`audio/${rel}`] = sent[`audio/${rel}`]; continue; } // 送りずみの音声は、手元に無くてよい
    const hash = createHash("sha256").update(readFileSync(join(audio, rel))).digest("hex");
    manifest[`audio/${rel}`] = hash;
    if (sent[`audio/${rel}`] !== hash) fresh.push({ rel, size: statSync(join(audio, rel)).size });
  }
}

const parts = [[]];
let size = 0;
for (const f of fresh) {
  if (size + f.size > LIMIT) { parts.push([]); size = 0; }
  parts.at(-1).push(f);
  size += f.size;
}

if (existsSync(out)) rmSync(out, { recursive: true });
const notYet = new Set(fresh.map((f) => `audio/${f.rel}`));
parts.forEach((part, i) => {
  const dir = join(out, `${i + 1}`);
  mkdirSync(join(dir, "site"), { recursive: true });
  for (const name of readdirSync(join(ROOT, "out"))) {
    if (name !== "audio") cpSync(join(ROOT, "out", name), join(dir, "site", name), { recursive: true });
  }
  writeFileSync(join(dir, "site/robots.txt"), "User-agent: *\nDisallow: /\n");
  for (const f of part) {
    cpSync(join(audio, f.rel), join(dir, "site/audio", f.rel), { recursive: true });
    notYet.delete(`audio/${f.rel}`);
  }
  cpSync(join(ROOT, "netlify/netlify.toml"), join(dir, "netlify.toml"));
  cpSync(join(ROOT, "netlify/fetch-audio.mjs"), join(dir, "fetch-audio.mjs"));
  const upTo = Object.fromEntries(Object.entries(manifest).filter(([path]) => !notYet.has(path)));
  writeFileSync(join(dir, "audio-manifest.json"), JSON.stringify(upTo, null, 1));
});
console.log(`${rounds.length}回・音声${Object.keys(manifest).length}本、新しく送る${fresh.length}本を${parts.length}つに分けた`);
