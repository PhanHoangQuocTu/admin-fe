'use client';

import { UserCheckIcon, UserMinusIcon, UsersIcon } from 'lucide-react';

import { useOverview, useRecentUsers } from '@/api/admin';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useTranslations } from '@/hooks';
import { useSessionStore } from '@/stores';
import { AdminError, AdminLoading } from './Feedback';

const metrics = [
  { key: 'totalUsers', Icon: UsersIcon },
  { key: 'activeUsers', Icon: UserCheckIcon },
  { key: 'inactiveUsers', Icon: UserMinusIcon },
] as const;

export function Dashboard() {
  const { t, locale } = useTranslations('admin');
  const user = useSessionStore((state) => state.user);
  const overview = useOverview();
  const recent = useRecentUsers();
  const format = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });

  return (
    <div className='gap-section grid'>
      <header className='grid gap-1.5 border-b pb-5'>
        <h1 className='text-3xl font-semibold tracking-tight'>{t('dashboard')}</h1>
        <p className='text-muted-foreground text-sm'>
          {user ? t('welcome', { name: user.fullName }) : t('dashboardDescription')}
        </p>
      </header>

      {overview.isPending && <AdminLoading />}
      {overview.isError && (
        <AdminError
          error={overview.error}
          retry={() => {
            void overview.refetch();
          }}
        />
      )}
      {overview.data && (
        <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
          {metrics.map(({ key, Icon }) => (
            <Card key={key} className='gap-3 py-4 shadow-none'>
              <CardHeader className='flex flex-row items-start justify-between gap-2'>
                <CardTitle className='text-muted-foreground text-sm'>{t(key)}</CardTitle>
                <span className='bg-muted grid size-8 shrink-0 place-items-center rounded-lg'>
                  <Icon className='size-4' aria-hidden='true' />
                </span>
              </CardHeader>
              <CardContent className='text-3xl font-semibold tracking-tight tabular-nums'>
                {format.format(overview.data[key])}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className='min-w-0 py-4 shadow-none'>
        <CardHeader>
          <CardTitle>
            <h2>{t('recentUsers')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recent.isPending && <AdminLoading />}
          {recent.isError && (
            <AdminError
              error={recent.error}
              retry={() => {
                void recent.refetch();
              }}
            />
          )}
          {recent.data?.length === 0 && (
            <p className='p-panel text-muted-foreground rounded-lg border border-dashed text-sm'>{t('emptyRecent')}</p>
          )}
          {recent.data && recent.data.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope='col'>{t('account')}</TableHead>
                  <TableHead scope='col'>{t('createdAt')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <p className='font-medium'>{row.fullName}</p>
                      <p className='text-muted-foreground'>{row.email}</p>
                    </TableCell>
                    <TableCell>{date.format(new Date(row.createdAt))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
