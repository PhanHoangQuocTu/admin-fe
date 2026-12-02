import type { Metadata } from 'next';
import { useTranslationsServer } from '@/hooks/useTranslationsServer';
import { toLocale } from '@/i18n/routing';
import { buildMetadata } from '@/lib/seo';

type TitleKey = 'signIn' | 'dashboard' | 'users' | 'userTracking' | 'auditLogs' | 'admins' | 'roles' | 'settings';

export async function useAdminMetadata(locale: string, path: string, title: TitleKey): Promise<Metadata> {
  const { t } = await useTranslationsServer('admin', locale);
  return buildMetadata({ locale: toLocale(locale), path, title: t(title), description: t('summary'), noIndex: true });
}
