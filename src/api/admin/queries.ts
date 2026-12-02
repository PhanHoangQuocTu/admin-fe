import { useQuery } from '@tanstack/react-query';
import { adminKeys } from './keys';
import { getOverview, getRecentUsers, getUserTracking, listAccounts, listRoles } from './requests';
import type { AccountFilters, TrackingWindow } from './type';

export const useOverview = () =>
  useQuery({ queryKey: adminKeys.overview, queryFn: ({ signal }) => getOverview(signal) });
export const useRecentUsers = () =>
  useQuery({ queryKey: adminKeys.recentUsers, queryFn: ({ signal }) => getRecentUsers(signal) });
export const useAccounts = (filters: AccountFilters) =>
  useQuery({ queryKey: [...adminKeys.accounts, filters], queryFn: ({ signal }) => listAccounts(filters, signal) });
export const useRoles = () => useQuery({ queryKey: adminKeys.roles, queryFn: ({ signal }) => listRoles(signal) });
export const useUserTracking = (windowMinutes: TrackingWindow) =>
  useQuery({
    queryKey: [...adminKeys.userTracking, windowMinutes],
    queryFn: ({ signal }) => getUserTracking(windowMinutes, signal),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
