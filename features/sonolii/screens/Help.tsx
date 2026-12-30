import { backTo } from '../lib/navigation';
import type { ScreenName } from '../types';
import { ArrowLeft, ChevronRight } from 'lucide-react';

interface HelpProps {
  navigate: (s: ScreenName) => void;
}

function getSupportLink() {
  const value = process.env.NEXT_PUBLIC_SONOLII_SUPPORT_URL?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || (url.protocol === 'mailto:' && url.pathname.includes('@'))) {
      return url.href;
    }
  } catch {
    // Keep the help page available if the support address has not been configured.
  }
  return null;
}

export default function Help({ navigate }: HelpProps) {
  const supportLink = getSupportLink();
  const faqs = [
    { q: '音声ファイルのアップロード上限は？', a: '1ファイルあたり最大200MBです。保存容量の使用状況は「設定 ＞ メディア管理」で確認できます。' },
    { q: '録音した音声はすぐ公開されますか？', a: 'いいえ。録音は非公開で保存されます。録音の保存後に「演奏として投稿する」を選ぶと、録音付きの投稿を作れます。' },
    { q: '投稿の公開範囲はどこで設定できますか？', a: 'マイページの「アカウント設定」で「プロフィール公開範囲」を変更し、「保存」を押してください。「公開」「フォロワーのみ公開」「非公開」の設定が投稿にも反映されます。' },
    { q: 'アンサンブル募集に応募するには？', a: '募集詳細から応募できます。募集者が承認・却下する仕組みです。メッセージは相手のプロフィールから開始できます。' },
    { q: '練習記録はどこで確認できますか？', a: '「練習」画面で日付別・曲別に確認できます。以前の月を見るには「過去の練習」を開いてください。記録した音声はメディア管理でも確認できます。' },
    { q: '保存した演奏や募集はどこで見られますか？', a: 'マイページの「保存済み」を開いてください。解除するには、コミュニティまたは詳細画面の「保存済み」を押してください。' },
    { q: 'トロフィーは何を集計していますか？', a: '発信は音声付きの演奏投稿、探求は練習時間、交流は他の人の投稿に自分が付けたいいねが対象です。毎月1日（日本時間）にリセットされます。次のランクまでの進み具合は本人だけが確認できます。' },
    { q: 'プロフィール画像を変えるには？', a: '「アカウント設定」の「画像を変更」から画像を選び、プレビューを確認して「画像を保存」を押してください。' },
    { q: '利用料金はかかりますか？', a: '現在は無料で利用できます。' },
    { q: '困ったときはどうすればいいですか？', a: '画面を再読み込みしても改善しない場合は、操作内容と発生時刻を控えてください。' },
  ];
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <button type="button" onClick={() => backTo(navigate, 'settings')} className="touch-target flex items-center gap-1.5 text-ink-600 hover:text-ink-900 mb-4 text-sm font-medium">
        <ArrowLeft size={18} /> 戻る
      </button>

      <h1 className="font-serif text-2xl font-bold text-ink-900 mb-6">ヘルプ・お問い合わせ</h1>

      <div className="community-entry mb-5">
        <h2 className="font-serif text-base font-semibold text-ink-900 mb-4">よくある質問</h2>
        <div className="space-y-2">
          {faqs.map(faq => (
            <details key={faq.q} className="group border-b border-ink-100">
              <summary className="flex items-center justify-between cursor-pointer p-3.5 list-none">
                <span className="text-sm font-medium text-ink-800">{faq.q}</span>
                <ChevronRight size={16} className="text-ink-400 group-open:rotate-90 transition-transform flex-shrink-0" />
              </summary>
              <p className="px-3.5 pb-3.5 text-sm text-ink-600 leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="community-entry">
        <h2 className="font-serif text-base font-semibold text-ink-900 mb-2">お問い合わせ</h2>
        <p className="mb-3 text-sm text-ink-600">不具合、退会手続きの相談、権利侵害の連絡を受け付けます。</p>
        <button type="button" onClick={() => navigate('support')} className="text-sm font-medium text-teal-700 underline">
          お問い合わせフォームを開く
        </button>
        {supportLink && (
          <a href={supportLink} className="mt-2 block text-sm text-teal-700 underline">別の窓口に連絡する</a>
        )}
      </div>
    </div>
  );
}
