# 道コン問リス

道コン過去問の英語リスニングを、年度と回をえらんで聞くサイト。https://doukon-monlis.netlify.app/

このブランチは Netlify 版。`main` は今の Vercel のサイトで、中身が違うので混ぜない。

- 回ごとのURL：`/<年度>/<回>/`（紙のQRの行き先。変えない）
- 2025年度から先は合言葉がいる（`netlify/edge-functions/gate.ts`）。合言葉は Netlify の環境変数 `PASSPHRASE`、鍵は `GATE_KEY`。
- 2025年度から先の音声と合言葉は、公開リポジトリのここには入れない。
- 第6回は載せない。

## 回を足す・直す

1. 通しの音声を `<年度>_no<回>.mp3` の名前で1つのフォルダに置き、切れ目の時刻を `scripts/cuts.mjs` に足す。
2. `node scripts/build-audio.mjs <音声の出力> public/audio <ここに無い音声>`（2017第1・2024第5・2025年度からは、リポジトリに入れていない）
3. `npm run build`
4. `node scripts/pack-netlify.mjs <音声の出力> <送るフォルダ> <前回の audio-manifest.json>`
5. 送るフォルダの `1/`、`2/` … を順に Netlify へ送る。一度に送れる大きさに限りがあるので、残りの音声はビルドのときに公開中のサイトから取ってくる（`netlify/fetch-audio.mjs`）。
