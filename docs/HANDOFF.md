# HANDOFF: 筋トレの記録アプリ（trainlog）（2026-12-08）

## 現在地（1行）
ステップ1（土台）を作り、公開できた（リポジトリは公開、Safari でログインできた）。ホーム画面のアプリでログインの入力欄を押すと、少しして画面が暗転して元に戻る（読み直される）。自動入力を使わない入力欄にしても直らなかった（2026-12-08）。原因を絞るための質問の答え待ち。

## 決定事項
- 仕様の正本は `docs/SPEC.md`。流れは `docs/WORKLOG.md`。決まりは `CLAUDE.md`（日本語・セキュリティ・Supabase・記録と整合性）。
- 残量アプリ（`yotteru/selflog`）と同じ Supabase プロジェクト・同じログイン。スキーマは `trainlog` / `trainlog_private`。ほかのアプリのスキーマには触らない。
- push 先：その会話の作業ブランチと `main` の両方（2026-12-06 利用者が確認）。PR は作らない。
- 作り：残量アプリと同じ（Vite + React + TypeScript の PWA、GitHub Pages、Supabase、vitest）。画面の名前はとりあえず「trainlog」。
- 進め方：残量アプリと同じ（仕様 §4.1）。要件を聞いて §1・§2 に書く → v0 の範囲と受け入れ基準 → モック → 段階ごとに実装。
- `yotteru/selflog` は読むだけ（作りと文書の書き方を揃えるため）。書き換え・push などは利用者が許可するまで絶対にしない。
- zanryo との連携は、trainlog ができて使い始めてから（同時に進めると整合性を保つのが大変）。
- Gemini の無料枠に記録と体の数値を送ってよい（名前などは送らない）。
- InBody はアプリの画面のスクリーンショットを読む。分析は毎回（終了）・週（InBody の保存）・月（月が変わって最初に開いたとき）。
- 記録の画面に前回の重さ・回数を出し、欄の最初の値にも入れる。種目は一度登録すれば一覧から選べる。
- 使えるのは `trainlog_private.members` に登録した本人だけ。
- 下のタブはホーム・記録・グラフ・設定。データは DB（仕様 §4.2）。版と日時は設定の一番下。
- 画面の形はモック 3版で決定（仕様 §3）。セットの定義（8〜12 回で1セット、1種目 3〜5 セット）、ウォームアップは記録しない、12 回に届いたら重さを1段上げる。

## 未決事項
- ホーム画面のアプリで入力欄を押すと落ちる件（2026-12-08）。利用者に聞いていること：zanryo のホーム画面のアプリで記録の入力はできるか、zanryo のアプリにはどうログインしたか、ほかのホーム画面のアプリでも起きるか。答えによって、キーボードを使わずに Safari からログインを引き継ぐ仕組み（Edge Function が要る）を考える。
- 分析で送るまとめの中身（仕様 §2.2 は案のまま。ステップ5で決める）。

## 次のアクション
1. 利用者に、ホーム画面のアプリでログインできるか確かめてもらう（固まるなら、zanryo でどう先に進めたか・どの欄で固まるかを聞く）。`docs/setup-step1.md` の「確かめること」の結果を聞き、`supabase/sql/README.md` の「流したか」を直す（ログインできたので 00・01・10 は流してある見込み）。
2. ステップ2（記録）：記録中・種目を選ぶ・あとから記録・終了（前回の値、上げどき）。DB の関数はステップ1の 01 にある（`workout_start`・`item_add`・`set_add`・`previous_sets` など）。画面はモック 3版と仕様 §3.3〜3.5。
3. 作業ごとに：`npx tsc -p .` と `npm test`（今 29 件）→ 画面は下の「画面の確かめ方」で iPhone 16・SE の大きさ → 文書を直す → 秘密の確認 → 作者メールを確かめてコミット → 2 つのブランチに push（Pages は main の push で置き直される）。

## 画面の確かめ方（リポジトリには入れていない）
- `VITE_BASE=/trainlog/ VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=x npx vite build` → `npx vite preview --base /trainlog/ --port 4173`。
- Playwright（入っているものを `require(<npm root -g>/playwright)` で読む）で、`https://example.supabase.co/**` を `route` で横取りして偽のデータを返す（`rpc/is_member` など）。ログインは localStorage の `trainlog-auth` に偽のセッション（`expires_at` を先の時刻に）を入れる。Service Worker は止める（`serviceWorkers: 'block'`）。画面は 393×852 と 375×667。
- 確かめ用のスクリプトは一時フォルダに置いたので、新しい会話には残らない。同じやり方で作り直す。

## 資産
- アプリ：`src/`（画面 `screens/`、部品 `components/`、ロジックとテスト `lib/`）。公開先 `https://yotteru.github.io/trainlog/`。アイコンは `scripts/make-icons.mjs` で作る。
- DB：`supabase/sql/`（一覧と流したかは `supabase/sql/README.md`）。テスト `supabase/tests/`（PGlite）。
- 公開：`.github/workflows/pages.yml`（main に push で置き直す）。
- 文書：`README.md`、`CLAUDE.md`、`docs/`（仕様・手順 `setup-step1.md`・作業ログ・この引き継ぎ）。
- モック：https://claude.ai/artifact/9uM9HXhDC5t7irdiKA8NeF

## 次セッションへの開始指示（コピペ用）
trainlog リポジトリの docs/HANDOFF.md と CLAUDE.md を読んで。着手前に不明点を全部質問して。なければ次のアクション1から開始して。説明は日本語で。
