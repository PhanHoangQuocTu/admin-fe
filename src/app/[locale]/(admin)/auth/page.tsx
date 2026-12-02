import { ROUTES } from '@/constants/routes';
import { SignIn } from '@/modules/Admin/SignIn';
import { useAdminMetadata } from '@/modules/Admin/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return useAdminMetadata((await params).locale, ROUTES.SIGN_IN, 'signIn');
}

export default function Page() {
  return <SignIn />;
}
