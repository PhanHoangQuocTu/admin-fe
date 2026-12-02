import { ROUTES } from '@/constants/routes';
import { z } from 'zod';
import { AuditLogs } from '@/modules/Admin/AuditLogs';
import { useAdminMetadata } from '@/modules/Admin/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.AUDIT_LOGS, 'auditLogs');
}

export default async function Page({ searchParams }: { searchParams: Promise<{ targetId?: string | string[] }> }) {
  const target = z.uuid().safeParse((await searchParams).targetId);
  return <AuditLogs initialTargetId={target.data} />;
}
