export const adminPath = '/v1/admin';

export const adminKeys = {
  auditLogs: ['admin', 'audit-logs'] as const,
  accounts: ['admin', 'accounts'] as const,
  overview: ['admin', 'overview'] as const,
  recentUsers: ['admin', 'recent-users'] as const,
  roles: ['admin', 'roles'] as const,
  userTracking: ['admin', 'user-tracking'] as const,
};
