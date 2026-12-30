'use client';

import { ArrowLeft } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { enterScreen, transition } from '../lib/navigation';

export function useOperationNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => { enterScreen(); }, [pathname]);
  return (href: string, intent?: string) => transition(router, href, intent);
}

export function OperationBack({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick}
    className="touch-target inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900">
    <ArrowLeft size={18} aria-hidden="true" /> {label}
  </button>;
}

export function OperationProfile({ name, onOpen }: { name: string; onOpen?: () => void }) {
  return onOpen ? <button type="button" onClick={onOpen}
    className="break-words text-left font-medium text-teal-700 underline underline-offset-2">{name}</button> : <span>{name}</span>;
}
