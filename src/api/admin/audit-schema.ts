import { z } from 'zod';

export const AUDIT_ACTIONS = [
  'USER_CREATED',
  'USER_UPDATED',
  'USER_STATUS_CHANGED',
  'USER_ROLE_CHANGED',
  'USER_ARCHIVED',
  'USER_RESTORED',
  'LOGIN_SUCCESS',
  'LOGIN_FAILURE',
  'LOGOUT',
  'LOGOUT_ALL',
  'PASSWORD_CHANGED',
  'REFRESH_REUSE_DETECTED',
] as const;

export const auditListQuery = z.strictObject({
  group: z.enum(['management', 'security']).optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  actorId: z.uuid().optional(),
  targetId: z.uuid().optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  cursor: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
  limit: z
    .string()
    .regex(/^(?:[1-9]\d?|100)$/)
    .optional(),
});

export type AuditFilters = Omit<z.infer<typeof auditListQuery>, 'limit'>;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditGroup = NonNullable<AuditFilters['group']>;
