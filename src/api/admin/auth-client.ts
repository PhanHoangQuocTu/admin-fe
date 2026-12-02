import { z } from 'zod';

import { INTERNAL_API_PREFIX } from '@/constants/const';
import { useSessionStore } from '@/stores';
import type { IApiError } from '@/types/type';
import { adminPath } from './keys';
import { type LoginInput, sessionSchema } from './schema';

const envelope = z.object({ data: sessionSchema });
let pendingRefresh: Promise<string | null> | undefined;

async function authRequest(action: 'login' | 'refresh' | 'logout', input?: LoginInput): Promise<unknown> {
  const response = await fetch(`${INTERNAL_API_PREFIX}${adminPath}/auth/${action}`, {
    method: 'POST',
    credentials: 'same-origin',
    ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = z.object({ code: z.string(), message: z.string() }).safeParse(result);
    throw {
      status: response.status,
      code: failure.success ? failure.data.code : undefined,
      message: failure.success ? failure.data.message : response.statusText,
      details: result,
    } satisfies IApiError;
  }
  return result;
}

// Rotating refresh cookies are shared across tabs on this origin.
export function withAuthLock<T>(operation: () => Promise<T>): Promise<T> {
  return typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('admin-auth-session', operation)
    : operation();
}

export function signIn(input: LoginInput) {
  return withAuthLock(async () => {
    const { data } = envelope.parse(await authRequest('login', input));
    useSessionStore.getState().setSession(data);
  });
}

export function signOut() {
  return withAuthLock(async () => {
    await authRequest('logout');
    useSessionStore.getState().clearSession();
  });
}

export function refreshSession(): Promise<string | null> {
  if (pendingRefresh) return pendingRefresh;
  pendingRefresh = withAuthLock(async () => {
    const revision = useSessionStore.getState().sessionRevision;
    try {
      const { data } = envelope.parse(await authRequest('refresh'));
      if (useSessionStore.getState().sessionRevision !== revision) return null;
      useSessionStore.getState().setSession(data);
      return data.accessToken;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'status' in error && error.status === 401) {
        if (useSessionStore.getState().sessionRevision === revision) useSessionStore.getState().clearSession();
        return null;
      }
      throw error;
    }
  }).finally(() => {
    pendingRefresh = undefined;
  });
  return pendingRefresh;
}
