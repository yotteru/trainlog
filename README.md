# trainlog
筋トレのメニューと記録をつけるアプリ（自分専用）。将来は残量アプリ（zanryo）と連携する。

- 仕様：`docs/SPEC.md`
- 今の状態と次にやること：`docs/HANDOFF.md`
- 作業の流れ：`docs/WORKLOG.md`
- 作業の決まり：`CLAUDE.md`
- 手順（段階ごとの「やること」と「確かめること」）：`docs/setup-step1.md`（土台）、`docs/setup-step2.md`（記録）
- DB に流す SQL の一覧と順番：`supabase/sql/README.md`
- 公開先（予定）：https://yotteru.github.io/trainlog/

## 開発

```bash
npm install
npx tsc -p .   # 型チェック
npm test       # テスト（アプリのロジックと、PGlite 上の SQL）
```
