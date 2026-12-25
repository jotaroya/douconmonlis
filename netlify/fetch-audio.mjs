// Netlify のビルドで動く。一度に送れる大きさに限りがあるので、送るのは新しい音声だけにし、
// 残りは今公開中のサイトから取ってくる。1本でも足りない・中身が違うときは失敗させ、今のサイトを残す。
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const files = Object.entries(JSON.parse(readFileSync("audio-manifest.json", "utf8")));
const sha = (b) => createHash("sha256").update(b).digest("hex");
let fetched = 0;

async function place([path, want]) {
  const file = join("site", path);
  if (existsSync(file)) {
    if (sha(readFileSync(file)) !== want) throw new Error(`中身が違う: ${path}`);
    return;
  }
  const res = await fetch(`${process.env.URL}/${path}`, { headers: { "x-gate-key": process.env.GATE_KEY } });
  if (!res.ok) throw new Error(`取れない: ${path} (${res.status})`);
  const body = Buffer.from(await res.arrayBuffer());
  if (sha(body) !== want) throw new Error(`公開中の物と中身が違う: ${path}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
  fetched++;
}

const todo = [...files];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let f; (f = todo.shift()); ) await place(f);
}));
console.log(`音声${files.length}本（うち公開中のサイトから${fetched}本）`);
