import { useQuery } from '@tanstack/react-query';

import { requestInternal } from '@/api/axios';
import { useSessionStore } from '@/stores';
import type { AuditAction, AuditFilters, AuditGroup } from './audit-schema';
import { adminKeys, adminPath } from './keys';
import type { AdminResponse } from './type';

export { AUDIT_ACTIONS, type AuditAction, type AuditFilters, type AuditGroup } from './audit-schema';

interface AuditAccount {
  id: string;
  name: string | null;
  nameSource: 'snapshot' | 'current' | null;
}

export interface AuditSummary {
  id: string;
  createdAt: string;
  group: AuditGroup;
  action: AuditAction;
  actor: AuditAccount | null;
  target: AuditAccount | null;
  createdRole: string | null;
  affectedCount: number;
}

export interface AuditDetail extends AuditSummary {
  requestId: string | null;
  reason: string | null;
  affectedIds: string[];
  changes: { field: string; before: string | null; after: string | null }[];
}

interface AuditPage {
  items: AuditSummary[];
  nextCursor: string | null;
}

export const auditKeys = {
  list: (session: number, filters: AuditFilters) => [...adminKeys.auditLogs, session, 'list', filters] as const,
  detail: (session: number, id: string | null) => [...adminKeys.auditLogs, session, 'detail', id] as const,
};

const path = `${adminPath}/audit-logs`;

export function useAuditLogs(filters: AuditFilters) {
  const session = useSessionStore((state) => state.sessionRevision);
  const allowed = useSessionStore((state) => state.permissions.includes('audit:read') && !state.requiresPasswordChange);
  return useQuery({
    queryKey: auditKeys.list(session, filters),
    enabled: allowed,
    queryFn: async ({ signal }) =>
      (await requestInternal.get<AdminResponse<AuditPage>>(path, { params: filters, signal })).data.data,
  });
}

export function useAuditLog(id: string | null) {
  const session = useSessionStore((state) => state.sessionRevision);
  const allowed = useSessionStore((state) => state.permissions.includes('audit:read') && !state.requiresPasswordChange);
  return useQuery({
    queryKey: auditKeys.detail(session, id),
    enabled: allowed && id !== null,
    queryFn: async ({ signal }) =>
      (await requestInternal.get<AdminResponse<AuditDetail>>(`${path}/${id}`, { signal })).data.data,
  });
}
