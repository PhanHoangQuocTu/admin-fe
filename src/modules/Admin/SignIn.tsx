'use client';

import { LockKeyholeIcon, ShieldCheckIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { signIn } from '@/api/admin';
import { type LoginInput, loginSchema } from '@/api/admin/schema';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTranslations } from '@/hooks';
import { validationFailure } from '@/lib/validation/validation-messages';
import { AdminError, AdminField } from './Feedback';

export function SignIn({ onSignIn = signIn }: { onSignIn?: (input: LoginInput) => Promise<void> }) {
  const { t } = useTranslations('admin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = loginSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!input.success) {
      setError(validationFailure(input.error));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await onSignIn(input.data);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className='w-full max-w-md shadow-sm'>
      <CardHeader className='gap-3'>
        <span className='bg-primary text-primary-foreground grid size-11 place-items-center rounded-xl'>
          <ShieldCheckIcon className='size-5' aria-hidden='true' />
        </span>
        <div className='grid gap-1.5'>
          <CardTitle>
            <h1 className='text-2xl tracking-tight'>{t('loginTitle')}</h1>
          </CardTitle>
          <CardDescription>{t('loginDescription')}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form method='post' noValidate className='grid gap-4' onSubmit={submit}>
          <AdminField id='login-email' type='email' name='email' autoComplete='username' required error={error} />
          <AdminField
            id='login-password'
            type='password'
            name='password'
            autoComplete='current-password'
            required
            error={error}
          />
          {error != null && <AdminError error={error} fields={['email', 'password']} />}
          <Button type='submit' className='mt-1 w-full' disabled={busy}>
            <LockKeyholeIcon aria-hidden='true' /> {busy ? t('loading') : t('signIn')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
