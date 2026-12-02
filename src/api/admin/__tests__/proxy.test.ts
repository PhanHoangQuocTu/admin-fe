import { describe, expect, it, vi } from 'vitest';

import { proxyAdminRequest } from '../proxy-server';

const appOrigin = 'http://localhost:3001';
const apiOrigin = 'http://localhost:3000';

function request(path: string, init?: RequestInit) {
  return new Request(`${appOrigin}/api/v1/admin/${path}`, init);
}

describe('admin API boundary', () => {
  it('forwards validated read-only audit queries and details with private response headers', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const upstream = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ data: {} }));
    const options = { appOrigin, apiOrigin, upstream };
    const headers = { Authorization: 'Bearer test' };
    for (const [resource, path] of [
      [`audit-logs?group=management&actorId=${id}&limit=100`, ['audit-logs']],
      [`audit-logs/${id}`, ['audit-logs', id]],
    ] as const) {
      const response = await proxyAdminRequest(request(resource, { headers }), [...path], options);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(String(upstream.mock.lastCall?.[0])).toBe(`${apiOrigin}/api/v1/admin/${resource}`);
    }
    for (const query of [
      'limit=0',
      'limit=101',
      'actorId=no',
      'from=yesterday',
      'group=all',
      'cursor=a%2Fb',
      'action=unknown',
      'raw=true',
      'limit=3&limit=4',
    ]) {
      expect(
        (await proxyAdminRequest(request(`audit-logs?${query}`, { headers }), ['audit-logs'], options)).status
      ).toBe(422);
    }
    expect((await proxyAdminRequest(request('audit-logs'), ['audit-logs'], options)).status).toBe(401);
    expect((await proxyAdminRequest(request('audit-logs/no', { headers }), ['audit-logs', 'no'], options)).status).toBe(
      404
    );
    expect(
      (await proxyAdminRequest(request(`audit-logs/${id}`, { headers, method: 'DELETE' }), ['audit-logs', id], options))
        .status
    ).toBe(404);
    expect(upstream).toHaveBeenCalledTimes(2);
  });
  it('forwards only supported user tracking windows to the backend', async () => {
    const upstream = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
    const headers = { Authorization: 'Bearer test' };
    const options = { appOrigin, apiOrigin, upstream };
    const path = ['dashboard', 'user-tracking'];

    const invalid = await proxyAdminRequest(
      request('dashboard/user-tracking?windowMinutes=45', { headers }),
      path,
      options
    );
    const duplicate = await proxyAdminRequest(
      request('dashboard/user-tracking?windowMinutes=30&windowMinutes=60', { headers }),
      path,
      options
    );
    const valid = await proxyAdminRequest(
      request('dashboard/user-tracking?windowMinutes=60', { headers }),
      path,
      options
    );

    expect(invalid.status).toBe(422);
    expect(duplicate.status).toBe(422);
    expect(valid.status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(String(upstream.mock.calls[0]?.[0])).toBe(
      `${apiOrigin}/api/v1/admin/dashboard/user-tracking?windowMinutes=60`
    );
  });
  it('forwards only the refresh cookie and keeps it HttpOnly and path-scoped on rotation', async () => {
    const cookie = 'refresh_token=new; Path=/api/v1/admin/auth; HttpOnly; SameSite=Strict';
    const upstream = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { headers: { 'Set-Cookie': cookie } }));
    const response = await proxyAdminRequest(
      request('auth/refresh', {
        method: 'POST',
        headers: { Origin: appOrigin, Cookie: 'other=private; refresh_token=old' },
      }),
      ['auth', 'refresh'],
      { appOrigin, apiOrigin, upstream }
    );

    expect(response.headers.get('set-cookie')).toBe(cookie);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
    expect(String(upstream.mock.calls[0]?.[0])).toBe(`${apiOrigin}/api/v1/admin/auth/refresh`);
    expect(new Headers(upstream.mock.calls[0]?.[1]?.headers).get('cookie')).toBe('refresh_token=old');
  });

  it('rejects cross-origin mutations before contacting the backend', async () => {
    const upstream = vi.fn<typeof fetch>();
    const response = await proxyAdminRequest(
      request('auth/logout', { method: 'POST', headers: { Origin: 'https://wrong.example' } }),
      ['auth', 'logout'],
      { appOrigin, apiOrigin, upstream }
    );

    expect(response.status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('rejects unknown paths and malformed writes', async () => {
    const upstream = vi.fn<typeof fetch>();
    const options = { appOrigin, apiOrigin, upstream };
    const unknown = await proxyAdminRequest(request('auth/unknown'), ['auth', 'unknown'], options);
    const invalid = await proxyAdminRequest(
      request('users', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: '{"role":"SUPER_ADMIN"}' }),
      ['users'],
      options
    );

    expect(unknown.status).toBe(404);
    expect(invalid.status).toBe(422);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('requires a bearer token for account data', async () => {
    const upstream = vi.fn<typeof fetch>();
    const response = await proxyAdminRequest(request('users'), ['users'], { appOrigin, apiOrigin, upstream });
    expect(response.status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('returns reusable field errors without forwarding invalid onboarding credentials', async () => {
    const upstream = vi.fn<typeof fetch>();
    const response = await proxyAdminRequest(
      request('auth/change-password', {
        method: 'POST',
        headers: { Authorization: 'Bearer test' },
        body: JSON.stringify({ fullName: '  ', currentPassword: 'temporary-secret', newPassword: 'a' }),
      }),
      ['auth', 'change-password'],
      { appOrigin, apiOrigin, upstream }
    );
    expect(response.status).toBe(422);
    const raw = await response.text();
    expect(raw).not.toContain('temporary-secret');
    expect(JSON.parse(raw)).toMatchObject({
      code: 'VALIDATION_FAILED',
      errors: expect.arrayContaining([
        { field: 'fullName', code: 'REQUIRED_FIELD' },
        { field: 'newPassword', code: 'VALUE_TOO_SHORT' },
        { field: 'confirmPassword', code: 'REQUIRED_FIELD' },
      ]),
    });
    expect(upstream).not.toHaveBeenCalled();
  });
});
