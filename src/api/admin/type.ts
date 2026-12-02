import type { Account, AccountRole, AccountStatus, accountSortFields } from './schema';

export interface AccountFilters {
  accountType: 'admin' | 'user';
  role?: AccountRole;
  sortBy: (typeof accountSortFields)[number];
  status?: AccountStatus;
  search?: string;
  page: number;
}

export interface Pagination {
  page: number;
  totalPages: number;
  totalItems: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AdminResponse<T> {
  data: T;
  meta: { pagination: Pagination } | null;
}

export interface Overview {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
}

export type AccountRow = Account & {
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
};

export type RecentUser = Pick<AccountRow, 'id' | 'fullName' | 'email' | 'status' | 'createdAt'>;
export type RolePermissions = { role: AccountRole; permissions: string[] };

export type TrackingWindow = 30 | 60;

export interface UserTrackingReport {
  asOf: string;
  timeZone: string;
  windowMinutes: TrackingWindow;
  login: {
    uniqueUsers: number;
    buckets: { startedAt: string; count: number }[];
    recent: { id: string; userId: string; fullName: string; email: string; signedInAt: string }[];
  };
  newUsers: { date: string; count: number }[];
}
