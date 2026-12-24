import { useAuth } from '@clerk/react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { readView, rememberView } from './navigation';

export function useViewState<T>(name: string, initial: T | (() => T)) {
  const { isLoaded, userId } = useAuth();
  const key = isLoaded ? JSON.stringify([userId ?? null, name]) : undefined;
  const state = useState<T>(initial);
  const [value, setValue] = state;
  const [restored, setRestored] = useState<string>();
  // Restore after hydration, once the browser has selected its history entry.
  useLayoutEffect(() => {
    if (key === undefined) return;
    const saved = readView<T>(key);
    if (saved !== undefined) setValue(() => saved);
    setRestored(key);
  }, [key, setValue]);
  useEffect(() => {
    if (key !== undefined && restored === key) rememberView(key, value);
  }, [key, value, restored]);
  return state;
}
