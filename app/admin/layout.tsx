'use client';

import type { ReactNode } from 'react';
import { useOperatorAccess } from '@/features/sonolii/lib/useOperatorAccess';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const access = useOperatorAccess();

  if (access === 'allowed') return children;
  return <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
    <p role="status" className="text-sm text-ink-600">
      {access === 'checking' ? '読み込み中…' : 'このページは表示できません。'}
    </p>
  </main>;
}
