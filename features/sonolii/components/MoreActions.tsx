'use client';

import { useAuth } from '@clerk/react';
import { MoreHorizontal } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export default function MoreActions({ label, children, align = 'end' }: { label: string; children: ReactNode; align?: 'start' | 'end' }) {
  const { isSignedIn } = useAuth();
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      const menu = details.current;
      if (menu && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    function closeOnEscape(event: KeyboardEvent) {
      const menu = details.current;
      if (event.key !== 'Escape' || !menu?.open || event.defaultPrevented) return;
      event.preventDefault();
      menu.open = false;
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  if (!isSignedIn) return null;

  return (
    <details ref={details} name="sonolii-more-actions" className={align === 'start' ? 'shrink-0' : 'relative shrink-0'}
      onToggle={event => setOpen(event.currentTarget.open)}>
      <summary ref={trigger} aria-label={label}
        className="touch-target flex cursor-pointer list-none items-center justify-center rounded-lg p-2 hover:bg-ink-50 [&::-webkit-details-marker]:hidden">
        <MoreHorizontal size={20} aria-hidden="true" />
      </summary>
      {open && (
        <div className={`absolute top-full z-30 mt-1 w-56 max-w-[calc(100vw-5rem)] space-y-1 rounded-lg border border-ink-200 bg-white p-2 text-left shadow-lg ${align === 'start' ? 'left-0' : 'right-0'}`}>
          {children}
        </div>
      )}
    </details>
  );
}
