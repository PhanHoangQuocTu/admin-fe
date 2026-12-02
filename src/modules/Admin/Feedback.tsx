'use client';

import { CircleAlertIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { z } from 'zod';

import { accountFieldLengths } from '@/api/admin/schema';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslations } from '@/hooks';
import { validationMessageKeys } from '@/lib/validation/validation-messages';

const errorKeys = {
  VALIDATION_FAILED: 'invalid',
  AUTH_INVALID_CREDENTIALS: 'credentials',
  ACCOUNT_INACTIVE: 'inactive',
  ACCOUNT_ARCHIVED: 'archived',
  PASSWORD_TOO_WEAK: 'password',
  PASSWORD_CONFIRMATION_MISMATCH: 'mismatch',
  PASSWORD_INCORRECT: 'current',
  USER_EMAIL_ALREADY_EXISTS: 'duplicate',
  ACCESS_FORBIDDEN: 'forbidden',
  PASSWORD_CHANGE_REQUIRED: 'setup',
  AUTH_UNAUTHORIZED: 'session',
  AUTH_SESSION_REVOKED: 'session',
  LAST_SUPER_ADMIN_PROTECTED: 'protected',
  AUTH_TOO_MANY_ATTEMPTS: 'rate',
  BACKEND_UNAVAILABLE: 'unavailable',
} as const;

const fieldLabels = {
  email: 'email',
  password: 'password',
  fullName: 'fullName',
  initialPassword: 'temporaryPassword',
  currentPassword: 'currentPassword',
  newPassword: 'newPassword',
  confirmPassword: 'confirmPassword',
} as const;

type FormField = keyof typeof fieldLabels;
const errorEnvelope = z.object({
  code: z.string().optional(),
  errors: z.array(z.object({ field: z.string(), code: z.string() })).optional(),
});

function fieldIssues(error: unknown) {
  const envelope = typeof error === 'object' && error !== null && 'details' in error ? error.details : error;
  const parsed = errorEnvelope.safeParse(envelope);
  return parsed.success ? (parsed.data.errors ?? []) : [];
}

export function AdminField({
  id,
  name,
  error,
  ...props
}: Omit<ComponentProps<typeof Input>, 'id' | 'name'> & { id: string; name: FormField; error?: unknown }) {
  const { t, locale } = useTranslations('admin');
  const { t: validation } = useTranslations('common.validation');
  const issues = fieldIssues(error).filter((issue) => issue.field === name);
  const code = issues[0]?.code;
  const key =
    code && Object.hasOwn(validationMessageKeys, code)
      ? validationMessageKeys[code as keyof typeof validationMessageKeys]
      : 'invalid';
  const label = t(fieldLabels[name]);
  const { nameMin, nameMax, emailMax, passwordMin, passwordMax } = accountFieldLengths;
  const bounds = { fullName: [nameMin, nameMax], email: [1, emailMax] };
  const [min, max] = name === 'fullName' || name === 'email' ? bounds[name] : [passwordMin, passwordMax];
  const limit = key === 'tooShort' ? min : max;
  const field = key === 'required' || key === 'invalid' ? label.toLocaleLowerCase(locale) : label;
  const message = issues.length ? validation(key, { field, limit }) : undefined;
  const description = [props['aria-describedby'], message ? `${id}-error` : undefined].filter(Boolean).join(' ');
  return (
    <div className='grid gap-2'>
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...props}
        id={id}
        name={name}
        aria-invalid={message ? true : undefined}
        aria-describedby={description || undefined}
      />
      <FieldError id={`${id}-error`}>{message}</FieldError>
    </div>
  );
}

export function AdminError({
  error,
  retry,
  fields,
}: {
  error: unknown;
  retry?: () => void;
  fields?: readonly FormField[];
}) {
  const { t } = useTranslations('admin');
  const issues = fieldIssues(error);
  if (fields && issues.length && issues.every((issue) => fields.some((field) => field === issue.field))) return null;
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null;
  const key =
    typeof code === 'string' && Object.hasOwn(errorKeys, code) ? errorKeys[code as keyof typeof errorKeys] : 'generic';
  return (
    <Alert variant='destructive'>
      <CircleAlertIcon />
      <AlertDescription className='flex flex-wrap items-center justify-between gap-3'>
        <span>{t(`errors.${key}`)}</span>
        {retry && (
          <Button type='button' size='sm' variant='outline' onClick={retry}>
            {t('tryAgain')}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function AdminLoading() {
  const { t } = useTranslations('admin');
  return (
    <div role='status' className='grid gap-3'>
      <span className='sr-only'>{t('loading')}</span>
      <Skeleton className='h-8 w-40' />
      <Skeleton className='h-28 w-full' />
    </div>
  );
}
