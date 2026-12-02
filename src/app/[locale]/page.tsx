import { ROUTES } from '@/constants/routes';
import { redirect } from '@/i18n/navigation';
import { toLocale } from '@/i18n/routing';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  redirect({ href: ROUTES.DASHBOARD, locale: toLocale((await params).locale) });
}
