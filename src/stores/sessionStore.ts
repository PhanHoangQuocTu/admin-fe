import { createSelectorFunctions } from 'auto-zustand-selectors-hook';
import { create } from 'zustand';

import type { Account, AdminSession } from '@/api/admin/schema';

export interface ISessionStore {
  status: 'waiting' | 'ready';
  user: Account | null;
  accessToken: string;
  permissions: readonly string[];
  requiresPasswordChange: boolean;
  /** Changes when private query data can no longer be shared with the current session. */
  sessionRevision: number;
  setSession: (session: AdminSession) => void;
  updateProfile: (user: Account) => void;
  clearSession: () => void;
}

const useBaseSessionStore = create<ISessionStore>()((set) => ({
  status: 'waiting',
  user: null,
  accessToken: '',
  permissions: [],
  requiresPasswordChange: false,
  sessionRevision: 0,
  setSession: ({ user, accessToken, permissions, requiresPasswordChange }) =>
    set((state) => ({
      status: 'ready',
      user,
      accessToken,
      permissions,
      requiresPasswordChange,
      sessionRevision:
        state.sessionRevision +
        Number(
          state.user?.id !== user.id ||
            state.user?.role !== user.role ||
            state.requiresPasswordChange !== requiresPasswordChange ||
            state.permissions.join() !== permissions.join()
        ),
    })),
  updateProfile: (user) => set((state) => (state.user?.id === user.id ? { user } : state)),
  clearSession: () =>
    set((state) => ({
      status: 'ready',
      accessToken: '',
      permissions: [],
      requiresPasswordChange: false,
      user: null,
      sessionRevision: state.sessionRevision + 1,
    })),
}));

export const useSessionStore = createSelectorFunctions(useBaseSessionStore);
