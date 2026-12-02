import { ROUTES } from '@/constants/routes';
import { useAdminMetadata } from '@/modules/Admin/metadata';
import { UserTracking } from '@/modules/Admin/UserTracking';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.USER_TRACKING, 'userTracking');
}

export default function Page() {
  return <UserTracking />;
}
