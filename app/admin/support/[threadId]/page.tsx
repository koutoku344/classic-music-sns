'use client';

import { useParams } from 'next/navigation';
import Support from '@/features/sonolii/screens/Support';

export default function Page() {
  const { threadId } = useParams<{ threadId: string }>();
  return <Support admin key={threadId} threadId={threadId} />;
}
