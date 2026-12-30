'use client';

import { useAuth } from '@clerk/react';
import { useEffect, useState } from 'react';
import { operationRequest } from './operationsApi';

type Access = 'checking' | 'allowed' | 'denied';

export function useOperatorAccess(): Access {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const [result, setResult] = useState<{ userId: string; allowed: boolean } | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) {
      setResult(null);
      return;
    }
    let active = true;
    setResult(null);
    void operationRequest<{ operator: boolean }>(getToken, '/admin/access')
      .then(data => { if (active) setResult({ userId, allowed: data.operator === true }); })
      .catch(() => { if (active) setResult({ userId, allowed: false }); });
    return () => { active = false; };
  }, [isLoaded, isSignedIn, userId, getToken]);

  if (!isLoaded) return 'checking';
  if (!isSignedIn || !userId) return 'denied';
  if (result?.userId !== userId) return 'checking';
  return result.allowed ? 'allowed' : 'denied';
}
