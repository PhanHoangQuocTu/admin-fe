import { useQueryClient } from '@tanstack/react-query';
import { adminKeys } from './keys';

export function useRefreshAccounts() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.accounts }),
      queryClient.invalidateQueries({ queryKey: adminKeys.overview }),
      queryClient.invalidateQueries({ queryKey: adminKeys.recentUsers }),
      queryClient.invalidateQueries({ queryKey: adminKeys.userTracking }),
    ]);
}
