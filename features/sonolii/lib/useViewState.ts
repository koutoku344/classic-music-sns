import { useEffect, useLayoutEffect, useState } from 'react';
import { readView, rememberView } from './navigation';

export function useViewState<T>(name: string, initial: T | (() => T)) {
  const state = useState<T>(initial);
  const [value, setValue] = state;
  const [restored, setRestored] = useState<string>();
  // Restore after hydration, once the browser has selected its history entry.
  useLayoutEffect(() => {
    const saved = readView<T>(name);
    if (saved !== undefined) setValue(() => saved);
    setRestored(name);
  }, [name, setValue]);
  useEffect(() => {
    if (restored === name) rememberView(name, value);
  }, [name, value, restored]);
  return state;
}
