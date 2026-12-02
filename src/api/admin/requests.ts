import { requestInternal as api } from '@/api/axios';
import { useSessionStore } from '@/stores';
import { adminPath } from './keys';
import type {
  Account,
  AccountInput,
  AccountStatus,
  ChangeRoleInput,
  CreateAccountInput,
  PasswordInput,
} from './schema';
import type {
  AccountFilters,
  AccountRow,
  AdminResponse,
  Overview,
  RecentUser,
  RolePermissions,
  TrackingWindow,
  UserTrackingReport,
} from './type';

export async function getUserTracking(windowMinutes: TrackingWindow, signal?: AbortSignal) {
  const response = await api.get<AdminResponse<UserTrackingReport>>(`${adminPath}/dashboard/user-tracking`, {
    params: { windowMinutes },
    signal,
  });
  return response.data.data;
}

export async function getOverview(signal?: AbortSignal) {
  return (await api.get<AdminResponse<Overview>>(`${adminPath}/dashboard/overview`, { signal })).data.data;
}

export async function getRecentUsers(signal?: AbortSignal) {
  return (await api.get<AdminResponse<RecentUser[]>>(`${adminPath}/dashboard/recent-users`, { signal })).data.data;
}

export async function listRoles(signal?: AbortSignal) {
  return (await api.get<AdminResponse<RolePermissions[]>>(`${adminPath}/roles`, { signal })).data.data;
}

export async function listAccounts(params: AccountFilters, signal?: AbortSignal) {
  return (await api.get<AdminResponse<AccountRow[]>>(`${adminPath}/users`, { params, signal })).data;
}

export async function createAccount(input: CreateAccountInput) {
  await api.post(`${adminPath}/users`, input);
}

export async function updateAccount(id: string, input: Partial<AccountInput>) {
  await api.patch(`${adminPath}/users/${id}`, input);
}

export async function changeRole(id: string, input: ChangeRoleInput) {
  await api.patch(`${adminPath}/users/${id}/role`, input);
}

export async function changeStatus(id: string, status: Exclude<AccountStatus, 'ARCHIVED'>) {
  await api.patch(`${adminPath}/users/${id}/status`, { status });
}

export async function archiveAccount(id: string) {
  await api.delete(`${adminPath}/users/${id}`);
}

export async function restoreAccount(id: string) {
  await api.post(`${adminPath}/users/${id}/restore`, {});
}

export async function changePassword(input: PasswordInput) {
  await api.post(`${adminPath}/auth/change-password`, input);
  useSessionStore.getState().clearSession();
}

export async function updateProfile(fullName: string) {
  const { data } = await api.patch<AdminResponse<Account>>(`${adminPath}/auth/me`, { fullName });
  useSessionStore.getState().updateProfile(data.data);
}
