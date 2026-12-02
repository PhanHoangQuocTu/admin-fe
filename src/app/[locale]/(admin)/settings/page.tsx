import { ROUTES } from '@/constants/routes';
import { Settings } from '@/modules/Admin/Settings';
import { useAdminMetadata } from '@/modules/Admin/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.SETTINGS, 'settings');
}

export default function Page() {
  return <Settings />;
}
