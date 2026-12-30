import { backTo } from '../lib/navigation';
import type { ScreenName } from '../types';
import { ArrowLeft } from 'lucide-react';

interface PrivacyProps {
  navigate: (s: ScreenName) => void;
}

export default function Privacy({ navigate }: PrivacyProps) {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <button onClick={() => backTo(navigate, 'settings')} className="flex items-center gap-1.5 text-ink-600 hover:text-ink-900 mb-4 text-sm font-medium">
        <ArrowLeft size={18} /> 戻る
      </button>

      <h1 className="font-serif text-2xl font-bold text-ink-900 mb-6">プライバシーポリシー</h1>

      <div className="community-entry space-y-5 text-sm leading-relaxed text-ink-700">
        <section>
          <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">1. 収集する情報</h2>
          <p>ログインに使用するメールアドレスやパスワードは認証サービスのClerkが管理します。SonoliiはClerkのユーザー識別子、表示名、楽器、地域などを保存します。また、投稿された演奏音声、画像、コメント等のコンテンツ情報を保存します。お問い合わせフォームを利用した場合は、問い合わせの会話を受付・対応のために保存します。問い合わせと通報の記録は、対応完了から最長1年以内に削除します。</p>
        </section>
        <section>
          <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">2. 情報の利用目的</h2>
          <ul className="list-disc list-inside space-y-1">
            <li>本サービスの提供・運営</li>
            <li>ユーザーサポート</li>
            <li>サービス改善のための分析</li>
            <li>重要なお知らせの送信</li>
          </ul>
        </section>
        <section>
          <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">3. 情報の公開範囲</h2>
          <p>ユーザーが公開設定にした投稿・演奏・募集・プロフィール情報は、他のユーザーに公開されます。閲覧を許可されていないプロフィールでは、ユーザー名（表示名）のみ表示します。非公開で保存した音声・画像は本人のみ閲覧でき、投稿に添付した音声・画像は投稿の公開範囲に従います。</p>
        </section>
        <section>
          <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">4. 情報の管理</h2>
          <p>本サービスは、ユーザーの個人情報を適切に管理し、不正アクセス、紛失、漏洩等を防止するための合理的な安全対策を実施します。</p>
        </section>
        <section>
          <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">5. 第三者提供</h2>
          <p>本サービスは、以下の場合を除き、ユーザーの個人情報を第三者に提供しません。</p>
          <ul className="list-disc list-inside space-y-1 mt-2">
            <li>ユーザーの同意がある場合</li>
            <li>法令に基づく場合</li>
            <li>サービス運営に必要な外部サービス（認証、ストレージ等）への提供</li>
          </ul>
        </section>
        <section>
          <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">6. アカウント削除</h2>
          <p>アカウント設定から退会できます。退会時は本人のアカウントや投稿、音声・画像、練習記録、DMの発言を削除します。DMの相手自身の発言は相手の履歴に残ります。退会完了の通知に確認済みメールアドレスを使用します。処理後は受付番号、時刻、結果を記録します。</p>
        </section>
        <p className="text-xs text-ink-400 pt-4 border-t border-ink-100">2026年9月30日 制定</p>
      </div>
    </div>
  );
}
