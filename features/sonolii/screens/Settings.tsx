import { useState } from 'react';
import { useClerk } from '@clerk/react';
import { clearViews, backTo } from '../lib/navigation';
import type { ScreenName } from '../types';
import { ArrowLeft, Ban, User, FileText, HardDrive, Shield, HelpCircle, LogOut, ChevronRight, UserMinus } from 'lucide-react';

interface SettingsProps {
  navigate: (s: ScreenName) => void;
}

export default function Settings({ navigate }: SettingsProps) {
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  async function logOut() {
    setSigningOut(true);
    setSignOutError('');
    try {
      await signOut();
      clearViews();
      window.location.replace('/');
    } catch {
      setSignOutError('ログアウトできませんでした。もう一度お試しください。');
      setSigningOut(false);
    }
  }

  const sections = [
    {
      title: 'アカウント',
      items: [
        { icon: User, label: 'アカウント設定', desc: 'プロフィールと公開範囲', screen: 'accountSettings' as ScreenName },
        { icon: HardDrive, label: 'メディア管理', desc: '録音・画像、保存容量とゴミ箱', screen: 'mediaManager' as ScreenName },
        { icon: Ban, label: 'ブロックしたユーザー', desc: '一覧とブロック解除', href: '/settings/blocks' },
      ],
    },
    {
      title: 'サポート',
      items: [
        { icon: FileText, label: '利用規約', desc: 'サービス利用に関する規約', screen: 'terms' as ScreenName },
        { icon: Shield, label: 'プライバシーポリシー', desc: '個人情報の取り扱い', screen: 'privacy' as ScreenName },
        { icon: HelpCircle, label: 'ヘルプ・お問い合わせ', desc: 'よくある質問・サポート', screen: 'help' as ScreenName },
      ],
    },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
      <button onClick={() => backTo(navigate, 'myPage')} className="flex items-center gap-1.5 text-ink-600 hover:text-ink-900 mb-4 text-sm font-medium">
        <ArrowLeft size={18} /> 戻る
      </button>

      <h1 className="sr-only">設定</h1>

      <div className="space-y-6">
        {sections.map((section) => (
          <div key={section.title}>
            <h2 className="text-xs font-medium text-ink-400 uppercase tracking-wide mb-2 px-1">{section.title}</h2>
            <div className="community-entry divide-y divide-ink-100">
              {section.items.map((item) => {
                const rowClass = "w-full flex items-center gap-3 py-4 hover:bg-teal-50 transition-colors text-left";
                const content = <>
                  <div className="w-9 h-9 rounded-lg bg-ink-50 flex items-center justify-center flex-shrink-0">
                    <item.icon size={18} className="text-ink-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink-900">{item.label}</p>
                    <p className="text-xs text-ink-400 mt-0.5">{item.desc}</p>
                  </div>
                  <ChevronRight size={18} className="text-ink-300 flex-shrink-0" />
                </>;
                return item.href !== undefined ? (
                  <a key={item.label} href={item.href} className={rowClass}>{content}</a>
                ) : (
                  <button key={item.label} type="button" onClick={() => navigate(item.screen)}
                    className={rowClass}>{content}</button>
                );
              })}
            </div>
          </div>
        ))}

        <div>
          <h2 className="text-xs font-medium text-ink-400 uppercase tracking-wide mb-2 px-1">その他</h2>
          <div className="community-entry divide-y divide-ink-100">
            <button
              type="button"
              onClick={() => void logOut()}
              disabled={signingOut}
              className="w-full flex items-center gap-3 py-4 hover:bg-teal-50 transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-lg bg-ink-50 flex items-center justify-center flex-shrink-0">
                <LogOut size={18} className="text-ink-600" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-ink-900">{signingOut ? 'ログアウト中…' : 'ログアウト'}</p>
                <p className="text-xs text-ink-400 mt-0.5">アカウントからログアウトします</p>
              </div>
            </button>
            <button type="button" onClick={() => navigate('accountDeletion')}
              className="w-full flex items-center gap-3 py-4 text-left hover:bg-teal-50">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-50">
                <UserMinus size={18} className="text-ink-600" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium text-ink-900">退会</span>
              <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden="true" />
            </button>
            {signOutError && <p role="alert" className="mt-2 text-sm text-red-600">{signOutError}</p>}
          </div>
        </div>

        <p className="text-center text-xs text-ink-300 pt-4">Sonolii v1.0.0</p>
      </div>
    </div>
  );
}
