'use client';

import { useParams } from 'next/navigation';
import RouteScreen from '../../_components/RouteScreen';

export default function Page() {
  const { threadId } = useParams<{ threadId: string }>();
  return <RouteScreen screen="support" id={threadId} />;
}
