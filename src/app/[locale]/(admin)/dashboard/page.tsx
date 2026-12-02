import { ROUTES } from '@/constants/routes';
import { Dashboard } from '@/modules/Admin/Dashboard';
import { useAdminMetadata } from '@/modules/Admin/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.DASHBOARD, 'dashboard');
}

export default function Page() {
  return <Dashboard />;
}
