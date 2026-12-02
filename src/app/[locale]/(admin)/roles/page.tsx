import { ROUTES } from '@/constants/routes';
import { Roles } from '@/modules/Admin/Roles';
import { useAdminMetadata } from '@/modules/Admin/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.ROLES, 'roles');
}

export default function Page() {
  return <Roles />;
}
