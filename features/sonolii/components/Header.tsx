import { useState } from 'react';
import type { ScreenName } from '../types';
import { Home, Music2, Calendar, Mic, Search, Bell, Mail, User, Settings, X } from 'lucide-react';
import AuthStatus from "./AuthStatus";

interface HeaderProps {
  current: ScreenName;
  navigate: (s: ScreenName, params?: Record<string, string>) => void;
  unreadNotifications: number;
  unreadMessages: number;
}

const navItems: { screen: ScreenName; label: string; icon: typeof Home }[] = [
  { screen: 'community', label: 'コミュニティ', icon: Home },
  { screen: 'practice', label: '練習', icon: Calendar },
  { screen: 'recording', label: '録音', icon: Mic },
  { screen: 'search', label: '検索', icon: Search },
  { screen: 'messages', label: 'メッセージ', icon: Mail },
];

export default function Header({ current, navigate, unreadNotifications, unreadMessages }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (s: ScreenName) => {
    if (s === 'community') return ['community', 'posts', 'postDetail', 'createPost', 'editPost', 'recruitmentDetail', 'createRecruitment'].includes(current);
    if (s === 'practice') return ['practice', 'practiceDetail', 'createPractice'].includes(current);
    if (s === 'recording') return ['recording'].includes(current);
    if (s === 'search') return ['search'].includes(current);
    if (s === 'messages') return ['messages', 'conversation'].includes(current);
    return false;
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-ink-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button onClick={() => navigate('community')} aria-label="Sonolii コミュニティ" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-lg bg-ink-50 border border-gold-300/50 flex items-center justify-center">
              <Music2 size={20} className="text-gold-600" />
            </div>
            <span className="font-serif text-2xl font-medium text-ink-900 hidden sm:block md:hidden lg:block">Sonolii</span>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(({ screen, label, icon: Icon }) => (
              <button
                key={screen}
                onClick={() => navigate(screen)}
                aria-current={isActive(screen) ? 'page' : undefined}
                className={`relative flex items-center gap-1 lg:gap-2 px-2 lg:px-4 py-2 border-b-2 text-sm font-medium transition-colors ${
                  isActive(screen) ? 'border-gold-500 text-gold-700' : 'border-transparent text-ink-600 hover:text-ink-900'
                }`}
              >
                <Icon size={18} />
                {label}
                {screen === 'messages' && unreadMessages > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-burgundy-500 rounded-full" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <button
              onClick={() => navigate('notifications')}
              aria-label="通知"
              className={`touch-target relative w-10 h-10 flex items-center justify-center transition-colors ${
                current === 'notifications' ? 'border-b-2 border-gold-500 text-gold-700' : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              <Bell size={20} />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-burgundy-500 rounded-full" />
              )}
            </button>
            <button
              onClick={() => navigate('myPage')}
              aria-label="マイページ"
              className={`touch-target w-10 h-10 flex items-center justify-center transition-colors ${
                ['myPage', 'followers', 'following', 'repertoire', 'addRepertoire', 'performanceHistory', 'subscription'].includes(current) ? 'border-b-2 border-gold-500 text-gold-700' : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              <User size={20} />
            </button>
            <button
              onClick={() => navigate('settings')}
              aria-label="設定"
              className={`touch-target w-10 h-10 flex items-center justify-center transition-colors ${
                ['settings', 'accountSettings', 'mediaManager', 'help', 'terms', 'privacy'].includes(current) ? 'border-b-2 border-gold-500 text-gold-700' : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              <Settings size={20} />
            </button>
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="メニューを開く" aria-expanded={menuOpen}
              className="touch-target md:hidden w-10 h-10 rounded-lg flex items-center justify-center text-ink-600 hover:bg-ink-50"
            >
              <div className="flex flex-col gap-1">
                <span className="w-5 h-0.5 bg-ink-600" />
                <span className="w-5 h-0.5 bg-ink-600" />
                <span className="w-5 h-0.5 bg-ink-600" />
              </div>
            </button>
          
            <AuthStatus />
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMenuOpen(false)}>
          <div className="absolute inset-0 bg-ink-900/30 backdrop-blur-sm animate-fade-in" />
          <div className="absolute right-0 top-0 bottom-0 w-64 max-w-full overflow-y-auto bg-white shadow-xl p-4 animate-slide-down" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setMenuOpen(false)} aria-label="メニューを閉じる" className="touch-target w-10 h-10 flex items-center justify-center text-ink-500 hover:bg-ink-50 rounded-lg mb-4">
              <X size={20} />
            </button>
            {navItems.map(({ screen, label, icon: Icon }) => (
              <button
                key={screen}
                onClick={() => { navigate(screen); setMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive(screen) ? 'bg-teal-50 text-teal-700' : 'text-ink-700 hover:bg-ink-50'
                }`}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
            <div className="border-t border-ink-100 my-2" />
            <button
              onClick={() => { navigate('notifications'); setMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                current === 'notifications' ? 'bg-teal-50 text-teal-700' : 'text-ink-700 hover:bg-ink-50'
              }`}
            >
              <Bell size={20} />
              通知
            </button>
            <button
              onClick={() => { navigate('myPage'); setMenuOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-ink-700 hover:bg-ink-50"
            >
              <User size={20} />
              マイページ
            </button>
            <button
              onClick={() => { navigate('settings'); setMenuOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-ink-700 hover:bg-ink-50"
            >
              <Settings size={20} />
              設定
            </button>
          </div>
        </div>
      )}
    </>
  );
}
