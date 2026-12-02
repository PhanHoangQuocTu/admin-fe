'use client';

import { useMutation } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { toast } from 'sonner';

import { changePassword, updateProfile } from '@/api/admin';
import { passwordSchema, profileSchema, setupSchema } from '@/api/admin/schema';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTranslations } from '@/hooks';
import { validationFailure } from '@/lib/validation/validation-messages';
import { useSessionStore } from '@/stores';
import { AdminError, AdminField } from './Feedback';

const passwordFields = ['currentPassword', 'newPassword', 'confirmPassword'] as const;

export function Settings() {
  const { t } = useTranslations('admin');
  const user = useSessionStore((state) => state.user);
  const required = useSessionStore((state) => state.requiresPasswordChange);
  const passwordAction = required ? 'completeSetup' : 'changePassword';
  const profile = useMutation({
    mutationFn: async (values: FormData) => {
      const input = profileSchema.safeParse(Object.fromEntries(values));
      if (!input.success) throw validationFailure(input.error);
      await updateProfile(input.data.fullName);
    },
    onSuccess: () => toast.success(t('saved')),
  });
  const password = useMutation({
    gcTime: 0,
    mutationFn: async (values: FormData) => {
      const input = (required ? setupSchema : passwordSchema).safeParse(Object.fromEntries(values));
      if (!input.success) throw validationFailure(input.error);
      await changePassword(input.data);
    },
    onSuccess: () => toast.success(t(required ? 'setupSaved' : 'passwordChanged')),
  });

  function submit(event: FormEvent<HTMLFormElement>, mutate: (values: FormData) => void) {
    event.preventDefault();
    mutate(new FormData(event.currentTarget));
  }

  return (
    <div className='grid w-full max-w-2xl gap-4'>
      <header className='grid gap-1.5'>
        <h1 className='text-3xl font-semibold tracking-tight'>{t(required ? 'setupTitle' : 'settings')}</h1>
        <p className='text-muted-foreground text-sm'>{t(required ? 'changeRequired' : 'settingsDescription')}</p>
      </header>
      {user && !required && (
        <Card className='shadow-none'>
          <CardHeader>
            <CardTitle>
              <h2>{t('profile')}</h2>
            </CardTitle>
            <CardDescription>{user.email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form method='post' noValidate className='grid gap-4' onSubmit={(event) => submit(event, profile.mutate)}>
              <AdminField
                id='profile-name'
                name='fullName'
                key={user.fullName}
                defaultValue={user.fullName}
                autoComplete='name'
                error={profile.error}
                required
              />
              {profile.error && <AdminError error={profile.error} fields={['fullName']} />}
              <Button type='submit' className='justify-self-start' disabled={profile.isPending}>
                {t(profile.isPending ? 'loading' : 'save')}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
      <Card className='shadow-none'>
        <CardHeader>
          <CardTitle>
            <h2>{t(required ? 'setupProfile' : 'changePassword')}</h2>
          </CardTitle>
          {required && <CardDescription className='break-all'>{user?.email}</CardDescription>}
          <CardDescription id='password-guidance'>{t('passwordHint')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form method='post' noValidate className='grid gap-4' onSubmit={(event) => submit(event, password.mutate)}>
            {required && (
              <AdminField id='setup-name' name='fullName' autoComplete='name' error={password.error} required />
            )}
            {passwordFields.map((field) => (
              <AdminField
                key={field}
                id={field}
                name={field}
                type='password'
                autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'}
                aria-describedby={field === 'newPassword' ? 'password-guidance' : undefined}
                error={password.error}
                required
              />
            ))}
            {password.error && <AdminError error={password.error} fields={['fullName', ...passwordFields]} />}
            <Button type='submit' className='justify-self-start' disabled={password.isPending}>
              {t(password.isPending ? 'loading' : passwordAction)}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
