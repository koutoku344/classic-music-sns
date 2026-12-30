# STEP16-C Web版のリリース準備

一般公開はWeb・iOS・Androidを揃えて行う。先にWebで共通APIと運用の流れを確立し、アプリからも同じ結果になるようにする。iPhoneではOAuthログイン、録音・非公開保存、Web版での再生、マイク拒否・通信断・ログアウトを実機で確認済み。Androidの実機確認は残っている。 [STEP16-Bの検証記録](https://github.com/koutoku344/classic-music-sns/blob/861a673e34a8c43f708273b70a7408302905b2d4/docs/step16-b-mobile-spike.md)

## 初回公開の機能

| 機能 | 動作 |
| --- | --- |
| 退会 | アカウント設定で二重確認し、Clerkの本人確認を経て受付する。受付後は対象アカウントの利用、新規アップロード、公開表示を制限する。 |
| 削除とDM | R2の音声・画像・アバター、Clerkアカウント、Neonの本人データを処理する。DMは本人の発言を削除し、相手の発言だけを「退会済みユーザー」との履歴として残す。現行DMのデータモデルは本文のみ。 |
| 完了通知 | 処理後に本人の確認済みメールアドレスに退会完了を通知する。処理記録は受付番号・受付時刻・完了時刻・結果で構成し、送信後はジョブから宛先を削除する。有効期限付きの旧トークン拒否情報は別のテーブルに一時保持する。 |
| 問い合わせ | ログイン後に `/support` から専用チャットを開始する。運営者は `/admin/support` から返信・完了・早期削除できる。 |
| 通報 | 対象投稿、コメント、募集、アカウント・プロフィール、DM一件を通報できる。運営者は `/admin/reports` の未対応一覧から対象だけを確認し、公開物の非表示・復元、停止・解除、対応済み・措置なしを記録する。 |
| 保持期間 | 問い合わせと通報は対応完了から1年経過後に定期削除する。運営者は完了済みの案件を前倒しで削除できる。 |
| 公開範囲とブロック | 募集はプロフィールの公開範囲を引き継ぐ。一覧・詳細・応募・保存済み・通知・通報で判定する。ブロックはフォローを解除し、新たなフォロー・DM送信・対象への反応や応募を制限する。 |
| 無料プラン | 初回は無料プランのみ。Workersのアップロード予約と容量表示は同じ3GBの上限を参照する。今後はこの判定をサーバー側のプラン情報に接続する。 |

## 隔離環境に反映するときの設定

1. Neonの隔離DBに、適用済みの番号を確認してから不足するマイグレーションを順番に適用する。この変更で追加する番号は 032〜035。Workerが使うDBロールで、新規関数の実行権限とテーブルの読み書きを確認する。
2. 隔離Workerのシークレット `SONOLII_ADMIN_CLERK_IDS` に、運営者として許可するClerkユーザーIDをカンマ区切りで設定する。一般アカウントから運営者APIが使えないことを確認する。旧問い合わせの `SUPPORT_EMAIL_*` は現行のチャットでは使用しない。旧テーブルに実データがあれば、反映前に既存の受付状況を確認する。
3. 退会検証には隔離Clerkの `CLERK_SECRET_KEY`、送信元 `ACCOUNT_EMAIL_FROM`、Cloudflare Email Serviceの送信バインディング `ACCOUNT_EMAIL`、隔離R2を設定する。準備が揃った環境で `ACCOUNT_DELETION_ENABLED=true` を設定し、検証アカウントで受付・削除・受信を通す。Cloudflare Workers Freeの送信先は確認済みアドレスに限られる。一般ユーザーへ送る環境では送信プランと独自ドメインの設定を確認する。[Cloudflare Email Service](https://developers.cloudflare.com/email-service/get-started/send-emails/)
4. 退会ジョブは15分間隔で動く。最初のR2削除は受付から45分以降に始める。メール送信後のDB更新に失敗した場合は、同じ受付番号のメールが再送される場合がある。
5. WebのClerk再認証、Workers・Neon・R2を連携した退会、完了メールの受信、STEP16-BのiPhone OAuth・録音経路を隔離環境で確認する。

リポジトリの差分を検証するコマンドは以下。

```bash
npx tsc --noEmit
npm run build
node --test $(find tests/integration -name '*.test.mjs' ! -name followers-feedback.test.mjs)

sonolii_db_test_dir=$(mktemp -d)
npm install --prefix "$sonolii_db_test_dir" --no-audit --no-fund @electric-sql/pglite
node tests/integration/step16-c-local-db.mjs "$sonolii_db_test_dir/node_modules/@electric-sql/pglite/dist/index.js"
```

`followers-feedback.test.mjs` は認証済みの実APIに書き込むため、接続先と検証アカウントを確認してから隔離環境で実行する。PGliteの検証ではメモリ内DBと架空のデータを使う。

## 退会の受け入れテスト

問い合わせ・通報の管理画面と返信通知の受け入れ確認後は、退会を確認する。既存の公開前環境で実施する場合は、退会用のテストアカウントAと、相手役Bを使う。

1. `sonolii-api` の `MEDIA_BUCKET` が対象R2を指し、Cronに `*/15 * * * *` があることを確認する。Clerkの `CLERK_SECRET_KEY` はWebの公開キーと同じインスタンスのものを使用する。
2. Cloudflare Email Serviceで送信元のドメインと宛先を設定する。API Workerへ送信用バインディング `ACCOUNT_EMAIL` を追加し、`ACCOUNT_EMAIL_FROM` に送信元アドレスを設定する。Workers Freeを使う場合、AのClerkで確認済みの主メールアドレスをCloudflareの確認済み宛先にも登録する。設定が揃ってから `ACCOUNT_DELETION_ENABLED` を文字列の `true` にする。 [Cloudflare Email Service](https://developers.cloudflare.com/email-service/get-started/send-emails/)
3. Aにテスト用の投稿・画像・音声・練習記録を用意し、AとBから1件ずつDMを送る。R2で確認する場合はAのSonolii内ユーザーIDとテストファイルのキーを控える。
4. Aで退会画面を開き、最初の確認からキャンセルしてログインとデータが維持されることを確認する。その後、二重確認を経て退会を申し込み、受付番号を控える。Clerkの再認証を確認する場合は、ログインから5分以上経過した状態で申し込む。
5. 受付後はAの公開データが表示されず、既存セッションからの操作も制限されることを確認する。R2削除は受付45分後以降に始まり、15分ごとのジョブで進む。テストデータが少量で再試行がなければ、受付から約75〜90分で完了する。
6. AのClerkアカウント、Sonolii内データ、R2のファイルが削除され、Aに完了メールが届くことを確認する。B側のDMには「退会済みユーザー」とB自身の発言だけが残り、新規送信はできないことを確認する。

NeonのSQL Editorで、受付番号を使って進捗を確認できる。以下は読み取りのみ。

```sql
SELECT r.id, r.status, r.requested_at, r.completed_at,
       j.phase, j.next_run_at
FROM public.account_deletion_requests AS r
LEFT JOIN public.account_deletion_jobs AS j ON j.request_id = r.id
WHERE r.id = '<受付番号>'::uuid;
```

完了時は `status` が `completed` になり、`phase` は空になる。`notify` のままならデータ削除後のメール送信待ち、または再試行待ち。完了と受信を確認してから、検証用に有効化した退会受付を無効にする。実サービスのテスト中にジョブの状態や時刻を手動で変更しない。

## 今後の順序

1. Web版の変更を隔離環境に反映し、画面と外部サービスを含む受け入れテストを行う。
2. 作品マスターを整備し、Web版の公開前最終確認を行う。
3. 確定した画面・API・利用制限を使ってiOS・Android版を作り、両OSで実機検証する。
4. ストア審査とリリース前の最終確認を経て、Web・iOS・Androidの一般公開日を揃える。

## 作品マスター

第一候補はMusicBrainzのCC0コアデータ。作曲者、作品、作曲者と作品の対応を既存の作品マスターに取り込む。日本語名・別名の補完にはWikidataのCC0構造化データを候補とする。サービスの公開対象と利用者が探す主要作品を具体化し、網羅率を確認する。未収録曲の手入力を維持する。 [MusicBrainzのデータライセンス](https://musicbrainz.org/doc/About/Data_License) ・ [MusicBrainzの作品データ](https://musicbrainz.org/doc/Work) ・ [Wikidataのライセンス](https://www.wikidata.org/wiki/Wikidata:Licensing)

元データのIDと出典を保持し、再取り込みで既存の記録との参照や独自登録を壊さないことを確認する。楽章、編曲、別名、Op.・BWVなどは重複させないように扱う。コアデータとそれ以外のライセンスを確認し、楽譜・録音・画像の利用許諾はメタデータとは別に確認する。

## Web版の公開前最終確認

| 確認 | 作業 |
| --- | --- |
| 機能の実装漏れ | 初回提供範囲と、画面・API・規約・ヘルプを照合する。正常系、操作権限、失敗時の復旧を確認する。 |
| Free・課金ユーザーの利用制限 | 容量・ファイル上限・保持期間・機能差を一覧にし、画面とAPIでの強制を照合する。上限直前、超過、並行アップロード、課金プラン失効・降格の扱いを検証する。初回公開はFreeのみ。課金の提供前に決済・解約とストアの要件を確認する。 |
| セキュリティ・コスト | 別ユーザーのデータ、非公開音声、署名付きURL、ログへの秘密情報の混入、レート制限、退会後の書き込みを確認する。 [コスト設計](cost.md) の前提に沿い、Workers・R2・Neon・Clerkの利用量から月額を再試算する。 |
| 著作権・商用利用 | 曲名などのメタデータ、作曲・編曲、実演・録音、画像などの素材ごとに出典、権利、利用範囲を確認する。ユーザー投稿を扱うサービスとして、許諾・利用条件・通報・取り下げの運用を確認する。 [文化庁 著作隣接権](https://www.bunka.go.jp/seisaku/chosakuken/seidokaisetsu/gaiyo/chosaku_rinsetsuken.html) ・ [JASRAC インターネットでの音楽利用](https://www.jasrac.or.jp/users/internet/pdf/internet-manual.pdf) |
| 約100名のダミーデータでの検証と初期化 | 隔離環境に架空ユーザー、投稿、練習記録、メディアなどを再生成できる手順で投入する。検索、ページ送り、スマホ・PCの表示、応答時間と利用量を確認する。約100名分のデータ量の検証と、同時アクセスの負荷検証を分けて行う。公開前はClerk・Neon・R2にテストデータがないことを確認し、作品マスターなど初期データを用意する。実データの削除を含む初期化は対象を確認してから行う。 |
