import { z } from 'zod';

export const roles = ['SUPER_ADMIN', 'ADMIN', 'LEARNER'] as const;
export const accountStatuses = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;
export const accountSortFields = ['createdAt', 'updatedAt', 'lastLoginAt'] as const;

export const accountFieldLengths = { nameMin: 2, nameMax: 150, emailMax: 254, passwordMin: 12, passwordMax: 128 };
const required = z.string({ error: ({ input }) => (input == null ? 'REQUIRED_FIELD' : 'INVALID_TYPE') });
const fullName = required
  .transform((name) => name.normalize('NFC').replace(/\s+/gu, ' ').trim())
  .pipe(
    required
      .min(1, 'REQUIRED_FIELD')
      .min(accountFieldLengths.nameMin, 'VALUE_TOO_SHORT')
      .max(accountFieldLengths.nameMax, 'VALUE_TOO_LONG')
      .refine((name) => ![...name].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127), {
        error: 'INVALID_CHARACTERS',
      })
  );
const email = required
  .transform((value) => value.normalize('NFKC').trim().toLowerCase())
  .pipe(required.min(1, 'REQUIRED_FIELD').max(accountFieldLengths.emailMax, 'VALUE_TOO_LONG'))
  .pipe(z.email({ error: 'INVALID_EMAIL' }));
const password = required.min(1, 'REQUIRED_FIELD').max(accountFieldLengths.passwordMax, 'VALUE_TOO_LONG');
const initialPassword = password.min(accountFieldLengths.passwordMin, 'VALUE_TOO_SHORT');
const reason = z.string().trim().max(500).optional();

export const loginSchema = z.strictObject({ email, password });
const passwordFields = {
  currentPassword: password,
  newPassword: initialPassword,
  confirmPassword: password,
};
const passwordMatches = (input: { newPassword: string; confirmPassword: string }) =>
  input.newPassword === input.confirmPassword;
const confirmationIssue = { path: ['confirmPassword'], error: 'PASSWORD_CONFIRMATION_MISMATCH' };
export const passwordSchema = z
  .strictObject({ ...passwordFields, fullName: fullName.optional() })
  .refine(passwordMatches, confirmationIssue);
export const setupSchema = z.strictObject({ ...passwordFields, fullName }).refine(passwordMatches, confirmationIssue);
export const profileSchema = z.strictObject({ fullName });
export const accountSchema = z.strictObject({ fullName, email });
export const createAccountSchema = accountSchema.extend({
  role: z.enum(['ADMIN', 'LEARNER']),
  initialPassword: initialPassword.optional(),
});
export const changeRoleSchema = z.strictObject({
  role: z.enum(['ADMIN', 'LEARNER']),
  initialPassword: initialPassword.optional(),
});
export const changeStatusSchema = z.strictObject({ status: z.enum(['ACTIVE', 'INACTIVE']), reason });
export const restoreAccountSchema = z.strictObject({ status: z.enum(['ACTIVE', 'INACTIVE']).optional() });
export const listAccountsQuery = z.strictObject({
  accountType: z.enum(['admin', 'user']).optional(),
  role: z.enum(roles).optional(),
  sortBy: z.enum(accountSortFields).optional(),
  status: z.enum(accountStatuses).optional(),
  search: z.string().trim().max(100).optional(),
  page: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .optional(),
  limit: z.enum(['10', '20', '50', '100']).optional(),
});

const userSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  email: z.string(),
  role: z.enum(roles),
  status: z.enum(accountStatuses),
});

export const sessionSchema = z.object({
  accessToken: z.string().min(1),
  user: userSchema,
  requiresPasswordChange: z.boolean(),
  permissions: z.array(z.string()),
});

export type Account = z.infer<typeof userSchema>;
export type AccountRole = Account['role'];
export type AccountStatus = Account['status'];
export type AdminSession = z.infer<typeof sessionSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
export type AccountInput = z.infer<typeof accountSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
