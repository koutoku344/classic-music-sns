'use client';

import { useParams } from 'next/navigation';
import AdminReports from '@/features/sonolii/screens/AdminReports';

export default function Page() {
  const { reportId } = useParams<{ reportId: string }>();
  return <AdminReports key={reportId} reportId={reportId} />;
}
