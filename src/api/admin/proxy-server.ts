import { z } from 'zod';
import { validationFailure } from '@/lib/validation/validation-messages';

import { auditListQuery } from './audit-schema';
import {
  accountSchema,
  changeRoleSchema,
  changeStatusSchema,
  createAccountSchema,
  listAccountsQuery,
  loginSchema,
  passwordSchema,
  profileSchema,
  restoreAccountSchema,
} from './schema';

type Endpoint = { public?: true; cookie?: 'send' | 'rotate'; body?: z.ZodType; query?: z.ZodType };

const endpoints: Partial<Record<string, Endpoint>> = {
  'POST auth/login': { public: true, cookie: 'rotate', body: loginSchema },
  'POST auth/refresh': { public: true, cookie: 'rotate' },
  'POST auth/logout': { public: true, cookie: 'rotate' },
  'GET auth/me': {},
  'PATCH auth/me': { body: profileSchema },
  'POST auth/change-password': { cookie: 'send', body: passwordSchema },
  'GET dashboard/overview': {},
  'GET dashboard/recent-users': {},
  'GET dashboard/user-tracking': { query: z.strictObject({ windowMinutes: z.enum(['30', '60']).optional() }) },
  'GET roles': {},
  'GET audit-logs': { query: auditListQuery },
  'GET audit-logs/:id': {},
  'GET users': { query: listAccountsQuery },
  'POST users': { body: createAccountSchema },
  'PATCH users/:id': { body: accountSchema.partial() },
  'PATCH users/:id/status': { body: changeStatusSchema },
  'PATCH users/:id/role': { body: changeRoleSchema },
  'DELETE users/:id': {},
  'POST users/:id/restore': { body: restoreAccountSchema },
};

const noStore = 'private, no-store';
const privateHeaders = { 'Cache-Control': noStore, 'X-Robots-Tag': 'noindex, nofollow, noarchive' };

function failure(status: number, code: string, message: string) {
  return Response.json({ code, message }, { status, headers: privateHeaders });
}

async function readJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let json = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(json + decoder.decode());
    size += value.byteLength;
    if (size > 16_384) {
      await reader.cancel();
      return null;
    }
    json += decoder.decode(value, { stream: true });
  }
}

interface ProxyOptions {
  appOrigin: string;
  apiOrigin: string;
  upstream?: typeof fetch;
}

export async function proxyAdminRequest(
  request: Request,
  path: string[],
  { appOrigin, apiOrigin, upstream = fetch }: ProxyOptions
): Promise<Response> {
  const [resource, id] = path;
  const record = (resource === 'users' || resource === 'audit-logs') && id !== undefined;
  if (record && !z.uuid().safeParse(id).success) return failure(404, 'NOT_FOUND', 'Not found');
  const key = (record ? [resource, ':id', ...path.slice(2)] : path).join('/');
  const endpoint = endpoints[`${request.method} ${key}`];
  if (!endpoint) {
    return failure(404, 'NOT_FOUND', 'Not found');
  }

  const origin = request.headers.get('origin');
  if (request.method !== 'GET' && origin && origin !== appOrigin) {
    return failure(403, 'ACCESS_FORBIDDEN', 'Untrusted origin');
  }

  const params = new URL(request.url).searchParams;
  if (
    params.size > 0 &&
    (!endpoint.query ||
      params.size !== new Set(params.keys()).size ||
      !endpoint.query.safeParse(Object.fromEntries(params.entries())).success)
  ) {
    return failure(422, 'VALIDATION_FAILED', 'Invalid parameters');
  }

  const headers = new Headers({ Accept: 'application/json' });
  const authorization = request.headers.get('authorization');
  if (!endpoint.public) {
    if (!authorization || !/^Bearer [^\s]{1,4096}$/i.test(authorization)) {
      return failure(401, 'AUTH_UNAUTHORIZED', 'Authentication required');
    }
    headers.set('Authorization', authorization);
  }

  let body: string | undefined;
  if (endpoint.body) {
    const input = endpoint.body.safeParse(await readJson(request).catch(() => null));
    if (!input.success) return Response.json(validationFailure(input.error), { status: 422, headers: privateHeaders });
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(input.data);
  }

  if (endpoint.cookie === 'rotate') {
    const cookie = /(?:^|;\s*)(refresh_token=[A-Za-z0-9_-]{1,256})(?=;|$)/.exec(
      request.headers.get('cookie') ?? ''
    )?.[1];
    if (cookie) headers.set('Cookie', cookie);
    if (origin) headers.set('Origin', origin);
  }
  const requestId = request.headers.get('x-request-id');
  if (requestId && /^[A-Za-z0-9_-]{1,64}$/.test(requestId)) headers.set('X-Request-Id', requestId);

  try {
    const url = new URL(`/api/v1/admin/${path.map(encodeURIComponent).join('/')}`, apiOrigin);
    url.search = params.toString();
    const response = await upstream(url, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]),
    });
    const responseHeaders = new Headers(privateHeaders);
    for (const name of ['content-type', 'retry-after', 'x-request-id']) {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (endpoint.cookie) {
      for (const cookie of response.headers.getSetCookie()) {
        if (cookie.startsWith('refresh_token=')) responseHeaders.append('Set-Cookie', cookie);
      }
    }
    return new Response(response.body, { status: response.status, headers: responseHeaders });
  } catch {
    return failure(502, 'BACKEND_UNAVAILABLE', 'Admin service unavailable');
  }
}
