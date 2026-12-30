# STEP16-B スマホ実機検証

Web版を先に初回リリース候補まで仕上げる。iOS・Androidは画面プログラムをアプリに同梱し、Webと同じ見た目と操作を目標とする。一般公開は3環境で揃える。アプリ全画面に着手する前に、既存バックエンドと端末機能の接続を先行確認する。

## 検証用アプリ

`mobile/step16b-spike` は1画面のExpoアプリ。通常のWeb画面や本番用アプリの実装方式は確定していない。ログインは同じClerkインスタンスの公開OAuthクライアントを利用し、録音と送信にはExpo Audio、FileSystem、Fetchを使う。既存の `GET /auth-check`、`POST /media/upload`、R2への署名付きPUT、`POST /media/{id}/complete`、`POST /media/{id}/read-url` を呼ぶ。新しいAPI、DB移行、公開投稿は作成しない。

終了後は、同一Clerkアカウントで、同じ検証環境のWeb版を開いて「設定 ＞ メディア管理」から音声を再生する。再生URLの発行確認だけでは再生合格にならない。APIの認証に失敗した場合は、利用環境のClerkインスタンス、トークン発行条件、Workersでの検証設定を照合する。認証チェックを外して検証を通さない。

## ClerkとWorkersの設定

1. 既存のSonolii Web版と同じ開発インスタンスの **OAuth applications** で、`Sonolii Mobile STEP16-B` を登録する。Redirect URIを `sonolii-step16b://oauth`、**Public** と **Require PKCE** を有効にする。Scopeは `openid`、同意画面は標準のAccount Portalを使う。 [ClerkのOAuth設定](https://clerk.com/docs/guides/configure/auth-strategies/oauth/how-clerk-implements-oauth)
2. OAuth applicationsの **Settings** でアクセストークン形式が **JWT** であることを確認し、**Include Audience** を有効にする。これらはインスタンスのOAuth設定なので、既存のOAuthクライアントがあれば変更の影響を先に確認する。アプリは認可時の `resource` に既存のAPIオリジンを指定する。 [Clerkのトークン検証](https://clerk.com/docs/guides/configure/auth-strategies/oauth/verify-oauth-tokens)
3. Worker `sonolii-api` のBindingsに、同じインスタンスの `CLERK_MOBILE_OAUTH_CLIENT_ID`（Client ID）、`CLERK_MOBILE_OAUTH_PUBLISHABLE_KEY`（`pk_test_…`）、`CLERK_SECRET_KEY`（`sk_test_…`）を設定する。これらはWranglerの `secret put --config backend/wrangler.jsonc` で設定できる。既存の `CLERK_JWT_KEY` は同じ開発インスタンスの署名検証鍵を使う。Secret Keyはアプリに含めない。モバイル用のOAuthトークンは認証確認、アップロード、保存確定、再生URLの発行だけに利用できる。

## 実機確認の起動手順

EASの `preview` 環境に、以下の公開環境変数を登録する。ローカルで構成を確認する場合は `.env.example` を `.env` にコピーして入力できる。OAuthの戻り先は専用ビルドの `sonolii-step16b://oauth` を使う。

| 環境変数 | 値 |
| --- | --- |
| `EXPO_PUBLIC_CLERK_OAUTH_ORIGIN` | その開発インスタンスのFrontend APIのHTTPSオリジン |
| `EXPO_PUBLIC_CLERK_OAUTH_CLIENT_ID` | 公開OAuthクライアントのClient ID |
| `EXPO_PUBLIC_SONOLII_API_ORIGIN` | `https://sonolii-api.g57cydy6ks.workers.dev` |

iPhone用はEASの内部配布で署名して登録済み端末に入れる。iOSの実機配布にはApple Developer Programの署名設定が必要。 [Expoの内部配布](https://docs.expo.dev/build/internal-distribution/)

```bash
cd mobile/step16b-spike
npm ci
npx eas-cli build --platform ios --profile preview
```

アプリを開き、同じテストユーザーでログインして「1. API認証を確認」を押す。成功したら数秒録音し、非公開で保存する。Web版の「設定 ＞ メディア管理」から実際に再生する。アプリのログアウトは、アプリのメモリ内のトークンを破棄する。ブラウザに既存のClerkセッションがあれば、次回の認可時に再利用されることがある。

## 合格条件

| 操作 | iPhone | Android |
| --- | --- | --- |
| Clerkでログインし、既存Workersの認証確認が成功 | 合格（2026-12-30） | 未実施 |
| マイク許可後、数秒録音して停止し、保存確定まで成功 | 合格（2026-12-30） | 未実施 |
| 同じテストアカウントのWeb版で、同じ録音を実際に再生できる | 合格（2026-12-30） | 未実施 |
| マイク拒否・通信失敗・ログアウト時の表示を確認 | 合格（2026-12-30） | 未実施 |
| 内部配布アプリに同梱した画面が起動し、認証後にアプリへ戻る | 合格（2026-12-30） | 未実施 |

音声は各端末で区別できる短いテスト録音を用意し、保存時刻と画面で表示されたメディアIDで追跡する。音声送信または保存確定が失敗して受付済みのメディアIDが表示された場合は、保存状況を確認してから再度録音する。

## iPhoneの異常系確認

1. iPhoneの「設定 → プライバシーとセキュリティ → マイク」でSonolii STEP16-Bをオフにする。アプリでAPI認証を済ませて「2. 録音を開始」を押し、マイク許可の案内が出て録音が始まらないことを確認する。確認後はマイクへのアクセスを戻す。
2. ログインした状態でiPhoneの機内モードをオンにし、Wi-Fiもオフにする。「1. API認証を確認」でエラーが表示され、録音を開始できないことを確認する。通信を戻して同じボタンを押し、認証が成功することを確認する。
3. 「ログアウト」を押し、ログイン画面に戻って録音・保存の操作が消えることを確認する。再ログインしてAPI認証が成功することを確認する。ブラウザにClerkセッションが残っている場合は、認証時に再利用されることがある。

## 画面実装方式の判断

現行Web版はクライアントの `RouteScreen` が `next/navigation`、ClerkのWeb用コンポーネント、ブラウザAPIを利用し、Vinextの配信・画面遷移を前提とする。同じWeb画面をアプリに同梱する案では、この依存を切り分けたクライアント用ビルドと、ログイン・録音の連携が必要になる。現行のWorkerやHTMLをそのまま同梱できると判断しない。

今回のアプリはReact Nativeで端末機能と共通APIの接続を確かめるための比較材料。既存Web画面の同梱も採用候補として残し、Webの主要操作とAPIが固まった段階で、配布時の差し替え、ログインへの復帰、録音の連携、画面の保守工数を比較する。Webの機能実装・運用整備はその間も進める。
