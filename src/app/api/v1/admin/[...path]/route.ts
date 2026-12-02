import { proxyAdminRequest } from '@/api/admin/proxy-server';
import { env } from '@/constants/env';
import { serverEnv } from '@/constants/server-env';

async function handle(request: Request, { params }: RouteContext<'/api/v1/admin/[...path]'>) {
  const { path } = await params;
  return proxyAdminRequest(request, path, { apiOrigin: serverEnv.adminApiOrigin, appOrigin: env.APP_URL });
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST };
