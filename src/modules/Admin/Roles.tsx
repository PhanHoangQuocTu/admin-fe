'use client';

import { CheckIcon } from 'lucide-react';

import { useRoles } from '@/api/admin';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useTranslations } from '@/hooks';
import { useSessionStore } from '@/stores';
import { AdminError, AdminLoading } from './Feedback';

const permissionLabels = {
  'dashboard:read': 'dashboardRead',
  'users:read': 'usersRead',
  'users:create': 'usersCreate',
  'users:update': 'usersUpdate',
  'users:archive': 'usersArchive',
  'admins:read': 'adminsRead',
  'admins:create': 'adminsCreate',
  'admins:assign-role': 'adminsAssignRole',
  'roles:read': 'rolesRead',
  'audit:read': 'auditRead',
} as const;

export function Roles() {
  const { t } = useTranslations('admin');
  const currentRole = useSessionStore((state) => state.user?.role);
  const query = useRoles();
  const roles = query.data ?? [];
  const permissions = [...new Set(roles.flatMap((role) => role.permissions))];
  return (
    <div className='gap-section grid'>
      <header className='grid gap-1.5'>
        <h1 className='text-3xl font-semibold tracking-tight'>{t('roles')}</h1>
        <p className='text-muted-foreground text-sm'>{t('rolesDescription')}</p>
      </header>
      {query.isPending && <AdminLoading />}
      {query.isError && (
        <AdminError
          error={query.error}
          retry={() => {
            void query.refetch();
          }}
        />
      )}
      {query.data && (
        <>
          <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
            {roles.map(({ role }) => (
              <Card key={role} className='gap-3 shadow-none'>
                <CardHeader>
                  <CardTitle>
                    <h2>{t(`roleNames.${role}`)}</h2>
                  </CardTitle>
                  {role === currentRole && <Badge variant='secondary'>{t('currentRole')}</Badge>}
                </CardHeader>
                <CardContent className='text-muted-foreground text-sm'>{t(`rolesDescriptions.${role}`)}</CardContent>
              </Card>
            ))}
          </div>
          <Card className='min-w-0 shadow-none'>
            <CardHeader>
              <CardTitle>
                <h2 id='permission-matrix'>{t('permissionMatrix')}</h2>
              </CardTitle>
              <CardDescription>{t('permissionMatrixDescription')}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table aria-labelledby='permission-matrix'>
                <TableHeader>
                  <TableRow>
                    <TableHead scope='col'>{t('permission')}</TableHead>
                    {roles.map(({ role }) => (
                      <TableHead key={role} scope='col' className='text-center'>
                        {t(`roleNames.${role}`)}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {permissions.map((permission) => (
                    <TableRow key={permission}>
                      <th scope='row' className='p-2 text-left font-medium'>
                        {Object.hasOwn(permissionLabels, permission)
                          ? t(`permissions.${permissionLabels[permission as keyof typeof permissionLabels]}`)
                          : permission}
                      </th>
                      {roles.map((role) => {
                        const granted = role.permissions.includes(permission);
                        return (
                          <TableCell key={role.role} className='text-center'>
                            <span className='sr-only'>{t(granted ? 'granted' : 'notGranted')}</span>
                            {granted ? (
                              <CheckIcon aria-hidden='true' className='mx-auto size-4' />
                            ) : (
                              <span aria-hidden='true'>—</span>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
