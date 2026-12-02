import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';

import { adminKeys } from '@/api/admin/keys';
import type { AdminSession } from '@/api/admin/schema';
import { useSessionStore } from '@/stores';
import { Accounts } from './Accounts';
import { AdminShell } from './AdminShell';
import { Dashboard } from './Dashboard';
import { AdminError, AdminLoading } from './Feedback';
import { Roles } from './Roles';
import { Settings } from './Settings';
import { SignIn } from './SignIn';
import { UserTracking } from './UserTracking';

const meta = {
  title: 'Admin/Console',
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true, navigation: { pathname: '/dashboard' } } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const session: AdminSession = {
  accessToken: 'storybook',
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'An Nguyen',
    email: 'an@example.com',
    role: 'SUPER_ADMIN',
    status: 'ACTIVE',
  },
  permissions: ['dashboard:read', 'users:read', 'users:create', 'users:update', 'admins:read', 'roles:read'],
  requiresPasswordChange: false,
};
const user = {
  id: '22222222-2222-4222-8222-222222222222',
  fullName: 'Linh Pham',
  email: 'linh@example.com',
  role: 'LEARNER',
  status: 'ACTIVE',
  createdAt: '2026-11-30T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  lastLoginAt: null,
};

function AdminFixture({
  children,
  requiresPasswordChange = false,
  withSignIns = true,
}: {
  children: ReactNode;
  requiresPasswordChange?: boolean;
  withSignIns?: boolean;
}) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } } });
    queryClient.setQueryData(adminKeys.overview, {
      totalUsers: 24,
      activeUsers: 22,
      inactiveUsers: 2,
    });
    queryClient.setQueryData(adminKeys.recentUsers, [user]);
    queryClient.setQueryData(adminKeys.roles, [
      { role: 'SUPER_ADMIN', permissions: ['dashboard:read', 'users:read', 'admins:read', 'roles:read'] },
      { role: 'ADMIN', permissions: ['dashboard:read', 'users:read', 'roles:read'] },
      { role: 'LEARNER', permissions: [] },
    ]);
    const asOf = '2026-12-02T09:00:00Z';
    for (const windowMinutes of [30, 60] as const) {
      queryClient.setQueryData([...adminKeys.userTracking, windowMinutes], {
        asOf,
        timeZone: 'Asia/Bangkok',
        windowMinutes,
        login: {
          uniqueUsers: withSignIns ? 1 : 0,
          buckets: Array.from({ length: windowMinutes / 5 }, (_, index) => ({
            startedAt: new Date(Date.parse(asOf) - (windowMinutes - index * 5) * 60_000).toISOString(),
            count: withSignIns && index === windowMinutes / 5 - 2 ? 1 : 0,
          })),
          recent: withSignIns ? [{ ...user, userId: user.id, signedInAt: '2026-12-02T08:52:00Z' }] : [],
        },
        newUsers: [1, 3, 0, 4, 2, 5, 1].map((count, index) => ({
          date: new Date(Date.parse(asOf) - (6 - index) * 86_400_000).toISOString().slice(0, 10),
          count,
        })),
      });
    }
    queryClient.setQueryData([...adminKeys.accounts, { accountType: 'user', sortBy: 'createdAt', page: 1 }], {
      data: [user],
      meta: { pagination: { page: 1, totalPages: 1, totalItems: 1, hasNextPage: false, hasPreviousPage: false } },
    });
    return queryClient;
  });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    useSessionStore.getState().setSession({ ...session, requiresPasswordChange });
    setReady(true);
    return () => useSessionStore.getState().clearSession();
  }, [requiresPasswordChange]);
  return <QueryClientProvider client={client}>{ready ? children : null}</QueryClientProvider>;
}

export const Login: Story = {
  render: () => (
    <div className='p-page-gutter grid min-h-svh place-items-center'>
      <SignIn
        onSignIn={async () => {
          throw { code: 'AUTH_INVALID_CREDENTIALS' };
        }}
      />
    </div>
  ),
};
export const Overview: Story = {
  render: () => (
    <AdminFixture>
      <AdminShell>
        <Dashboard />
      </AdminShell>
    </AdminFixture>
  ),
};
export const Users: Story = {
  render: () => (
    <AdminFixture>
      <div className='p-page-gutter'>
        <Accounts />
      </div>
    </AdminFixture>
  ),
};
export const RoleGuide: Story = {
  render: () => (
    <AdminFixture>
      <div className='p-page-gutter'>
        <Roles />
      </div>
    </AdminFixture>
  ),
};

export const Tracking: Story = {
  render: () => (
    <AdminFixture>
      <div className='p-page-gutter'>
        <UserTracking />
      </div>
    </AdminFixture>
  ),
};

export const TrackingWithoutSignIns: Story = {
  render: () => (
    <AdminFixture withSignIns={false}>
      <div className='p-page-gutter'>
        <UserTracking />
      </div>
    </AdminFixture>
  ),
};
export const AccountSettings: Story = {
  render: () => (
    <AdminFixture>
      <div className='p-page-gutter'>
        <Settings />
      </div>
    </AdminFixture>
  ),
};
export const FirstSignIn: Story = {
  render: () => (
    <AdminFixture requiresPasswordChange>
      <div className='p-page-gutter'>
        <Settings />
      </div>
    </AdminFixture>
  ),
};
export const Feedback: Story = {
  render: () => (
    <div className='p-page-gutter grid gap-4'>
      <AdminError error={{ code: 'BACKEND_UNAVAILABLE' }} />
      <AdminLoading />
    </div>
  ),
};
