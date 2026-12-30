import { ArrowLeft, ChevronRight, Flag, MessageCircle } from 'lucide-react';

const sections = [
  { href: '/admin/reports', label: '通報対応', description: '通報内容の確認と措置の記録', icon: Flag },
  { href: '/admin/support', label: '問い合わせ対応', description: '問い合わせの確認と返信', icon: MessageCircle },
];

export default function AdminPage() {
  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
    <a href="/my-page" className="touch-target inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900">
      <ArrowLeft size={18} aria-hidden="true" /> マイページに戻る
    </a>
    <h1 className="font-serif text-2xl font-bold text-ink-900">全体管理</h1>
    <nav aria-label="全体管理" className="community-entry divide-y divide-ink-100">
      {sections.map(({ href, label, description, icon: Icon }) => (
        <a key={href} href={href} className="flex items-center gap-3 py-4 hover:bg-teal-50">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-50">
            <Icon size={18} className="text-ink-600" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-ink-900">{label}</span>
            <span className="block text-xs text-ink-500">{description}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-ink-400" aria-hidden="true" />
        </a>
      ))}
    </nav>
  </main>;
}
