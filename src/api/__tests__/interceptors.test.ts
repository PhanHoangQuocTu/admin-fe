import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

import type { AdminSession } from '@/api/admin/schema';
import { useSessionStore } from '@/stores';
import { createErrorInterceptor, normalizeApiError, requestInterceptor } from '../interceptors';

const session: AdminSession = {
  accessToken: 'old',
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Test Admin',
    email: 'admin@example.com',
    role: 'ADMIN',
    status: 'ACTIVE',
  },
  permissions: ['dashboard:read'],
  requiresPasswordChange: false,
};

const makeConfig = () => ({ headers: new AxiosHeaders() }) as InternalAxiosRequestConfig;
const makeError = (config: InternalAxiosRequestConfig, status: number, data: unknown = {}) =>
  new axios.AxiosError('Request failed', 'ERR', config, undefined, {
    status,
    statusText: '',
    headers: {},
    config,
    data,
  });

describe('axios interceptors', () => {
  beforeEach(() => useSessionStore.getState().clearSession());
  afterEach(() => vi.unstubAllGlobals());

  it('adds the bearer token', () => {
    useSessionStore.getState().setSession(session);
    expect(requestInterceptor(makeConfig()).headers.get('Authorization')).toBe('Bearer old');
  });

  it('normalises legacy and admin API errors', () => {
    const legacy = makeError(makeConfig(), 400, { meta: { code: 4001, message: 'Invalid input' } });
    expect(normalizeApiError(legacy)).toMatchObject({ status: 400, message: 'Invalid input', code: 4001 });
    const admin = makeError(makeConfig(), 409, { code: 'LAST_SUPER_ADMIN_PROTECTED', message: 'Conflict', meta: null });
    expect(normalizeApiError(admin).code).toBe('LAST_SUPER_ADMIN_PROTECTED');
  });

  it('uses one cookie refresh to retry concurrent 401 responses', async () => {
    useSessionStore.getState().setSession(session);
    const fetchRefresh = vi.fn().mockResolvedValue(Response.json({ data: { ...session, accessToken: 'new' } }));
    vi.stubGlobal('fetch', fetchRefresh);
    const instance = vi.fn().mockResolvedValue({ data: 'retried' });
    const intercept = createErrorInterceptor(instance as never);
    const first = makeError(requestInterceptor(makeConfig()), 401);
    const second = makeError(requestInterceptor(makeConfig()), 401);

    await expect(Promise.all([intercept(first), intercept(second)])).resolves.toEqual([
      { data: 'retried' },
      { data: 'retried' },
    ]);
    expect(fetchRefresh).toHaveBeenCalledExactlyOnceWith('/api/v1/admin/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
    });
    expect(useSessionStore.getState().accessToken).toBe('new');
    expect(instance).toHaveBeenCalledTimes(2);
  });

  it('clears the session after a rejected refresh', async () => {
    useSessionStore.getState().setSession(session);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
    const instance = vi.fn();
    await expect(
      createErrorInterceptor(instance as never)(makeError(requestInterceptor(makeConfig()), 401))
    ).rejects.toMatchObject({ status: 401 });
    expect(useSessionStore.getState().accessToken).toBe('');
    expect(instance).not.toHaveBeenCalled();
  });

  it('does not replay a request when refresh returns a different identity', async () => {
    useSessionStore.getState().setSession(session);
    const other = { ...session.user, id: '22222222-2222-4222-8222-222222222222' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ data: { ...session, user: other } })));
    const instance = vi.fn();
    await expect(
      createErrorInterceptor(instance as never)(makeError(requestInterceptor(makeConfig()), 401))
    ).rejects.toMatchObject({ status: 401 });
    expect(instance).not.toHaveBeenCalled();
    expect(useSessionStore.getState().user?.id).toBe(other.id);
  });
});
