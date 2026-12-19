import { useEffect, useState } from 'react';
import { readView, rememberView } from './navigation';

export function useViewState<T>(name: string, initial: T | (() => T)) {
  const state = useState<T>(() => {
    const saved = readView<T>(name);
    if (saved !== undefined) return saved;
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  const [value] = state;
  useEffect(() => { rememberView(name, value); }, [name, value]);
  return state;
}
