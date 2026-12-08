# ステップ1：土台（データベース・アプリの公開・ログイン）

ここまでで、iPhone のホーム画面から trainlog を開いてログインでき、設定の一番下に版と日時が出るところまで進む。
筋トレの記録はステップ2で使えるようになる。

> **Supabase は zanryo・shiori と同じプロジェクトを使う。** このアプリのものには、すべて `trainlog` という名前を付けて分けている
> （DB は `trainlog` / `trainlog_private` スキーマ、Edge Function は `trainlog-…`、シークレットは `TRAINLOG_…`）。
> zanryo のスキーマ・関数・シークレットには触らない。

## 1. 入れる前の確認（読むだけ）

zanryo と同じプロジェクトの **SQL Editor** で、`supabase/sql/00_check_before_install.sql` の中身を貼り付けて実行する。

- 1 と 2 の result が **OK** なら次に進む。
- 1 が NG：`trainlog` という名前がすでにある。入れずに相談する。
- 2 が「注意」：開いているプロジェクトが zanryo のものと違うかもしれない。プロジェクトを確かめる。

## 2. スキーマを入れる

SQL Editor で `supabase/sql/01_schema.sql` の中身を貼り付けて実行する（「Success. No rows returned」と出ればよい）。

- もう一度流してしまっても「すでに実行済みです」と出て、何も変わらない。

### Data API に trainlog を公開する

**Project Settings → Data API → Exposed schemas** に `trainlog` を**追加**して保存する。

- `public` や `zanryo` など、すでにあるものは**消さない**。
- `trainlog_private` は**追加しない**（テーブルはここにあり、アプリから直接は触らせない）。

## 3. 自分を「使える人」として登録する

1. **Authentication → Users** で自分の UID を確かめる。zanryo と同じメールアドレスで使うので、**zanryo のユーザーをそのまま使う**（新しく作らない）。
   - アプリにログインして「まだ登録されていません」と出たときは、その画面にも UID が出る。
2. `supabase/sql/10_add_member.sql` の `<USER_ID>` を自分の UID に書き換えて実行する。最後に登録した UID が1行出ればよい。

## 4. GitHub Pages に置く

0. **リポジトリを公開にする**（無料の GitHub Pages は公開リポジトリでしか使えない。zanryo の selflog と同じ）。
   - 2026-12-08 に公開になったのを確かめた（済み）。やり方：**Settings → General → Danger Zone → Change visibility → Public**。
   - 公開しても大丈夫な理由：リポジトリに秘密の値（キー・パスワード）や個人情報（メールアドレス・体の数値）を入れていない。履歴全体（コミットの作者欄を含む）も 2026-12-06 に確かめ、作者は noreply だけ、秘密の値・メールアドレスは無かった。ブラウザに渡る Supabase の URL と公開用のキーは、もともと公開してよい値。データを守っているのは RLS と使える人のリスト（`trainlog_private.members`）。
   - 公開にする直前に、念のため最新の履歴をもう一度確かめる（CLAUDE.md の「秘密の確認」と、`git log --all --format='%an <%ae> | %cn <%ce>' | sort -u` で noreply だけか）。
1. **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にする。
2. **Settings → Secrets and variables → Actions → Variables** に2つ追加する（zanryo と同じ値。Secrets ではなく Variables でよい。どちらもブラウザに渡ってよい値）：

   | 名前 | 値 |
   |---|---|
   | `VITE_SUPABASE_URL` | Project URL（`https://<project-ref>.supabase.co`） |
   | `VITE_SUPABASE_ANON_KEY` | 公開用のキー（`anon` または `publishable`） |

   - `service_role` / `secret`（`sb_secret_` で始まる）キーは**絶対に入れない**。
   - 値は Supabase の **Project Settings → API Keys** にある。zanryo のリポジトリ（selflog）の Variables と同じ値。
3. **Actions → Deploy PWA to GitHub Pages → Run workflow** で実行する。
   - 緑になれば `https://yotteru.github.io/trainlog/` で開ける。以後は main に push するたびに自動で置き直される。
   - 1 と 2 の前に main へ push された分は失敗（赤）になっているが、Run workflow で置き直せば大丈夫。

## 5. iPhone に入れて、ログインする

1. **Safari** で `https://yotteru.github.io/trainlog/` を開く。
2. **zanryo と同じメールアドレス**を入れて「次へ」、**同じパスワード**を入れて「はじめる」。
3. Safari の共有ボタン →「ホーム画面に追加」。

## 確かめること

- [ ] ログインすると、ホームに「準備ができました。」と今日の日付が出る。
- [ ] 下のタブ（ホーム・記録・グラフ・設定）を押すと画面が切り替わる。
- [ ] 設定の一番下に「trainlog　版 xxxxxxx・日時 に作成」が出る（xxxxxxx は GitHub のコミットの先頭7文字）。
- [ ] 設定の「ログアウト」でログイン画面に戻る。
- [ ] zanryo はこれまでどおり使える（ログインし直しは不要。保存場所を分けている）。

### うまくいかないとき

| 画面に出ること | 原因と直し方 |
|---|---|
| 「設定がありません」 | 手順4-2 の Variables が無いまま置かれた。追加して Run workflow をやり直す |
| 「データベースの準備がまだのようです」＋ `PGRST106` など | 手順2 の Exposed schemas に `trainlog` が無い。追加して保存し、開き直す |
| 「データベースの準備がまだのようです」＋ `PGRST202` | 01 を流したのと違うプロジェクトを見ている、または 01 がまだ。手順1〜2 をやり直す |
| 「まだ登録されていません」 | 手順3 がまだ。画面に出ている UID で 10 を流す |
| 「メールアドレスかパスワードが違います」 | zanryo と同じものを入れる。zanryo のパスワードを変えたなら、それと同じ |
| ホーム画面のアプリで、入力欄を押すと暗転して元に戻る（落ちる） | メールとパスワードの欄が同じ画面にあると起きる（iOS・iPadOS）。今の版は2段階（メールだけ → パスワードだけ）。1画面目に「次へ」ボタンが無ければ古い版なので、アプリを閉じて開き直す（新しい版に入れ替わる）か、ホーム画面から削除して Safari から入れ直す |

## やめるとき

SQL Editor で `supabase/sql/99_uninstall.sql` を流す（trainlog のデータと関数だけが消える。zanryo・shiori には影響しない）。
Exposed schemas から `trainlog` を外す。
