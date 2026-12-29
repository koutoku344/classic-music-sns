# STEP16-B スマホ実機検証

Web版を先に初回リリース候補まで仕上げる。iOS・Androidは画面プログラムをアプリに同梱し、Webと同じ見た目と操作を目標とする。一般公開は3環境で揃える。アプリ全画面に着手する前に、既存バックエンドと端末機能の接続を先行確認する。

## 検証用アプリ

`mobile/step16b-spike` は1画面のExpoアプリ。通常のWeb画面や本番用アプリの実装方式は確定していない。ログインはClerkのホスト型認証を利用し、録音と送信にはExpo Audio、FileSystem、Fetchを使う。既存の `GET /auth-check`、`POST /media/upload`、R2への署名付きPUT、`POST /media/{id}/complete`、`POST /media/{id}/read-url` を呼ぶ。新しいAPI、DB移行、公開投稿は作成しない。

終了後は、同一Clerkアカウントで、同じ検証環境のWeb版を開いて「設定 ＞ メディア管理」から音声を再生する。再生URLの発行確認だけでは再生合格にならない。APIの認証に失敗した場合は、利用環境のClerkインスタンス、トークン発行条件、Workersでの検証設定を照合する。認証チェックを外して検証を通さない。

## 実機確認の起動手順

1. 検証用のWeb・Workers・Neon・R2・Clerkの組を確認し、テストアカウントを用意する。Web版と検証アプリに同じ検証用Clerkインスタンスを使う。ClerkのNative applications設定でNative APIを確認する。検証アプリにはテスト用Clerk公開キーのみを入れる。 [Clerk Expo Quickstart](https://clerk.com/docs/expo/getting-started/quickstart)
2. プロジェクト内の `.env.example` を `.env` にコピーし、`EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` と `EXPO_PUBLIC_SONOLII_API_ORIGIN` を設定する。APIには末尾パスのないHTTPSオリジンを入れる。ClerkのSecret KeyやR2のアクセスキーは入れない。
3. 対応するExpo Goがある端末では `npm run start` でQRコードから起動する。WSLのネットワークから端末が接続できない場合は、ローカルネットワーク設定を確認する。配布用に画面が同梱されることと、アプリ固有の認証コールバックは、Expo Goとは別に内部配布ビルドで確認する。EASのプロジェクト設定・配布用認証情報が用意できたら、同じディレクトリで `npx eas-cli build --platform all --profile preview` を使える。 [Expo Build](https://docs.expo.dev/build/introduction/)

```bash
cd mobile/step16b-spike
npm ci
cp .env.example .env
# .env を編集してから実行
npm run start
```

## 合格条件

| 操作 | iPhone | Android |
| --- | --- | --- |
| Clerkでログインし、既存Workersの認証確認が成功 | 未実施 | 未実施 |
| マイク許可後、数秒録音して停止し、保存確定まで成功 | 未実施 | 未実施 |
| 同じテストアカウントのWeb版で、同じ録音を実際に再生できる | 未実施 | 未実施 |
| マイク拒否・通信失敗・ログアウト時の表示を確認 | 未実施 | 未実施 |
| 内部配布アプリに同梱した画面が起動し、認証後にアプリへ戻る | 未実施 | 未実施 |

音声は各端末で区別できる短いテスト録音を用意し、保存時刻と画面で表示されたメディアIDで追跡する。音声送信または保存確定が失敗して受付済みのメディアIDが表示された場合は、保存状況を確認してから再度録音する。

## 画面実装方式の判断

現行Web版はクライアントの `RouteScreen` が `next/navigation`、ClerkのWeb用コンポーネント、ブラウザAPIを利用し、Vinextの配信・画面遷移を前提とする。同じWeb画面をアプリに同梱する案では、この依存を切り分けたクライアント用ビルドと、ログイン・録音の連携が必要になる。現行のWorkerやHTMLをそのまま同梱できると判断しない。

今回のアプリはReact Nativeで端末機能と共通APIの接続を確かめるための比較材料。既存Web画面の同梱も採用候補として残し、Webの主要操作とAPIが固まった段階で、配布時の差し替え、ログインへの復帰、録音の連携、画面の保守工数を比較する。Webの機能実装・運用整備はその間も進める。

## QRコードが表示されない場合

検証アプリの対象プラットフォームはiOSとAndroid。Web版の配信は既存のCloudflare環境を引き続き使用する。

- Expo用に開いていたPCブラウザのプレビュータブがあれば閉じ、Expo Goを指定して `npm run start -- --go --tunnel` で起動する。トンネル向けの依存パッケージのインストールを求められた場合は、内容を確認して進める。QRコードが出てからiPhoneのカメラで読み取る。
- `Starting Metro Bundler` の後もQRが出ない場合、トンネルが接続したという出力や `ngrok` 関連の警告があるか確認する。起動時のブラウザ向けビルドエラーと、トンネルの接続状態は別に確認する。

## iPhoneでExpo Goが終了する場合

- 検証アプリはExpo SDK 58。iPhoneのExpo Goの「Supported SDK」が 58.0.0 であることを確認し、Expo GoとWSLのExpo CLIに同じExpoアカウントでログインする。WSL側は `npx expo login`。Expoアカウントは開発アプリを開くために使い、Sonolii画面が開いた後のClerkログインには普段の検証アカウントを使う。 [Expo GoのSDK 57とログイン要件](https://expo.dev/changelog/expo-go-57-login)
- SDK更新後は `npm ci --prefer-offline --fetch-retries=3 --no-audit` を実行して依存関係を揃え、`npm run start -- --go --tunnel --clear` で新しいQRコードを表示する。既存の `.env` を使う。
- ngrokの `GET /` が200でも、アプリの起動には別途JavaScriptの取得が必要。マニフェストの `runtimeVersion` は `exposdk:58.0.0`、`launchAsset.url` は通常の `https://` で始まることを確認する。
- 再度終了したら、QR読み取り後のMetroログに `iOS Bundling` や `iOS Bundled` が出たかを記録する。端末のiOSとExpo Goのバージョンも記録する。SDKとアカウントを揃えた後も終了する場合は、端末側のクラッシュ情報を確認し、必要に応じて内部配布アプリで確認する。
