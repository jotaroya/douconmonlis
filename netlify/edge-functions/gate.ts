// 2025年度から先のページと音声は、合言葉を入れた人だけに出す。
// 合言葉は環境変数 PASSPHRASE、クッキーと公開作業用の鍵は GATE_KEY。どちらもこのファイルには書かない。
declare const Netlify: { env: { get(name: string): string | undefined } };

const LOCKED_FROM = 2025; // app/rounds.ts とそろえる
const COOKIE = "doulis_pass";
const DAYS = 180;
const NO_STORE = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };

const sha = async (s: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
};
// 大文字・全角・空白のちがいは気にしない
const clean = (s: string) => s.normalize("NFKC").replace(/\s/g, "").toLowerCase();

/** %エンコードなどで書き方を変えても、年度が入っていれば止める */
function isLocked(pathname: string) {
  let path = pathname;
  for (let i = 0; i < 5; i++) {
    try {
      const next = decodeURIComponent(path);
      if (next === path) break;
      path = next;
    } catch {
      return true;
    }
  }
  if (path.includes("%")) return true;
  return path.normalize("NFKC").split(/[/\\]+/).some((s) => /^\s*20\d\d\s*$/.test(s) && Number(s) >= LOCKED_FROM);
}

const page = (wrong: boolean) => `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>合言葉｜道コン問リス</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;background:#f3f6fb;color:#1c2333;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif}
form{width:100%;max-width:400px;background:#fff;border:1px solid #d5dcea;border-radius:20px;padding:28px 22px;box-shadow:0 8px 30px #1c233314}
h1{font-size:22px;margin:0 0 6px}p{margin:0 0 18px;font-size:15px;line-height:1.7;color:#5b6577}
label{display:block;font-weight:700;font-size:15px;margin-bottom:8px}
input{width:100%;font-size:18px;padding:13px 14px;border:2px solid #d5dcea;border-radius:12px}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #3d63c9;outline-offset:2px}
button{width:100%;margin-top:14px;font:inherit;font-size:17px;font-weight:700;padding:14px;border:0;border-radius:12px;background:#c93c82;color:#fff;cursor:pointer}
.e{color:#b3261e;font-weight:700;margin:12px 0 0}a{display:block;margin-top:18px;padding:8px;text-align:center;font-size:15px;font-weight:700;color:#3d63c9}</style></head><body><form method="post">
<h1>道コン問リス</h1><p>2025年度からの リスニングは、合言葉を 入れると 聞けます。</p>
<label for="p">合言葉</label><input id="p" name="p" type="text" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" required autofocus>
<button>ひらく</button>${wrong ? '<p class="e" role="alert">合言葉が ちがいます。もう一度 入れてください。</p>' : ""}
<a href="/">ほかの年度を えらぶ</a></form></body></html>`;

const login = (wrong: boolean) =>
  new Response(page(wrong), { status: 401, headers: { ...NO_STORE, "content-type": "text/html; charset=utf-8" } });

export default async function gate(request: Request) {
  const url = new URL(request.url);
  if (!isLocked(url.pathname)) return; // 2024年度まで・トップはそのまま

  const pass = clean(Netlify.env.get("PASSPHRASE") ?? "");
  const key = Netlify.env.get("GATE_KEY") ?? "";
  if (!pass || !key) return new Response("準備中です", { status: 503, headers: { ...NO_STORE, "content-type": "text/plain; charset=utf-8" } });

  if (request.headers.get("x-gate-key") === key) return; // netlify/fetch-audio.mjs から
  const token = await sha(`${key}|${pass}`);
  const back = (extra = {}) => new Response(null, { status: 303, headers: { ...NO_STORE, location: url.pathname + url.search, ...extra } });

  const known = (request.headers.get("cookie") ?? "").split(/;\s*/).includes(`${COOKIE}=${token}`);
  if (known) return request.method === "POST" ? back() : undefined;

  if (request.method === "POST") {
    const form = await request.formData().catch(() => null);
    if (clean(String(form?.get("p") ?? "").slice(0, 100)) === pass) {
      return back({ "set-cookie": `${COOKIE}=${token}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` });
    }
    await new Promise((r) => setTimeout(r, 700));
    return login(true);
  }
  if ((request.headers.get("accept") ?? "").includes("text/html")) return login(false);
  return new Response("合言葉がいります", { status: 401, headers: { ...NO_STORE, "content-type": "text/plain; charset=utf-8" } });
}

// 書き方を変えたURLも調べるので、全部の住所で動かす
export const config = { path: "/*" };
