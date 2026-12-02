import { ROUTES } from '@/constants/routes';
import { Accounts } from '@/modules/Admin/Accounts';
import { useAdminMetadata } from '@/modules/Admin/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.ADMINS, 'admins');
}

export default function Page() {
  return <Accounts admins />;
}
