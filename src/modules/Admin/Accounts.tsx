'use client';

import { EllipsisIcon, PlusIcon, SearchIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';

import {
  archiveAccount,
  changeRole,
  changeStatus,
  createAccount,
  restoreAccount,
  updateAccount,
  useAccounts,
  useRefreshAccounts,
} from '@/api/admin';
import {
  type Account,
  type AccountRole,
  type AccountStatus,
  accountSortFields,
  accountStatuses,
  createAccountSchema,
  accountSchema,
  changeRoleSchema,
} from '@/api/admin/schema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useTranslations } from '@/hooks';
import { ROUTES } from '@/constants/routes';
import { Link } from '@/i18n/navigation';
import { validationFailure } from '@/lib/validation/validation-messages';
import { useSessionStore } from '@/stores';
import { ZodError } from 'zod';
import { AdminError, AdminField, AdminLoading } from './Feedback';

type RowAction = 'edit' | 'promote' | 'demote' | 'activate' | 'deactivate' | 'archive' | 'restore';
type Operation = { kind: 'create' } | { kind: RowAction; target: Account };

function actionsFor(target: Account, self: string | undefined, permissions: readonly string[]): RowAction[] {
  if (target.status === 'ARCHIVED') return permissions.includes('users:archive') ? ['restore'] : [];
  const actions: RowAction[] = [];
  if (permissions.includes('users:update')) {
    actions.push('edit');
    if (target.id !== self) actions.push(target.status === 'ACTIVE' ? 'deactivate' : 'activate');
  }
  if (permissions.includes('admins:assign-role') && target.role !== 'SUPER_ADMIN' && target.id !== self) {
    actions.push(target.role === 'LEARNER' ? 'promote' : 'demote');
  }
  if (permissions.includes('users:archive') && target.id !== self) actions.push('archive');
  return actions;
}

function AccountDialog({ operation, admins, onClose }: { operation: Operation; admins: boolean; onClose: () => void }) {
  const { t } = useTranslations('admin');
  const refresh = useRefreshAccounts();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const { kind } = operation;
  const target = 'target' in operation ? operation.target : undefined;
  const showProfile = kind === 'create' || kind === 'edit';
  const showPassword = (kind === 'create' && admins) || kind === 'promote';
  const title = kind === 'create' ? t(admins ? 'createAdmin' : 'createUser') : t(kind);
  const submitLabel = showProfile ? t('save') : title;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError(undefined);
    setBusy(true);
    try {
      if (kind === 'create') {
        const input = createAccountSchema.parse({ ...fields, role: admins ? 'ADMIN' : 'LEARNER' });
        await createAccount(input);
      } else if (target) {
        const id = target.id;
        if (kind === 'edit') {
          const profile = accountSchema.parse(fields);
          const patch = {
            ...(profile.fullName === target.fullName ? {} : { fullName: profile.fullName }),
            ...(profile.email === target.email ? {} : { email: profile.email }),
          };
          if (Object.keys(patch).length) await updateAccount(id, patch);
        } else if (kind === 'promote') {
          await changeRole(id, changeRoleSchema.parse({ role: 'ADMIN', ...fields }));
        } else if (kind === 'demote') {
          await changeRole(id, { role: 'LEARNER' });
        } else if (kind === 'archive') {
          await archiveAccount(id);
        } else if (kind === 'restore') {
          await restoreAccount(id);
        } else {
          await changeStatus(id, kind === 'activate' ? 'ACTIVE' : 'INACTIVE');
        }
      }
      void refresh();
      toast.success(t('saved'));
      onClose();
    } catch (failure) {
      setError(failure instanceof ZodError ? validationFailure(failure) : failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          requestAnimationFrame(() => document.getElementById('accounts-search')?.focus());
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {target && (
            <DialogDescription>{t('confirmAccount', { action: title, name: target.fullName })}</DialogDescription>
          )}
        </DialogHeader>
        <form method='post' noValidate className='grid gap-4' onSubmit={submit}>
          {showProfile && (
            <>
              <AdminField id='record-name' name='fullName' defaultValue={target?.fullName} error={error} required />
              <AdminField
                id='record-email'
                name='email'
                type='email'
                defaultValue={target?.email}
                error={error}
                required
              />
            </>
          )}
          {showPassword && (
            <div className='grid gap-2'>
              <AdminField
                id='record-password'
                name='initialPassword'
                type='password'
                autoComplete='new-password'
                error={error}
                aria-describedby='temporary-hint'
                required
              />
              <p id='temporary-hint' className='text-muted-foreground text-sm'>
                {t('temporaryHint')}
              </p>
            </div>
          )}
          {error != null && <AdminError error={error} fields={['fullName', 'email', 'initialPassword']} />}
          <DialogFooter>
            <Button type='button' variant='outline' onClick={onClose} disabled={busy}>
              {t('cancel')}
            </Button>
            <Button
              type='submit'
              variant={kind === 'archive' || kind === 'deactivate' || kind === 'demote' ? 'destructive' : 'default'}
              disabled={busy}
            >
              {busy ? t('loading') : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Accounts({ admins = false }: { admins?: boolean }) {
  const { t, locale } = useTranslations('admin');
  const permissions = useSessionStore((state) => state.permissions);
  const self = useSessionStore((state) => state.user?.id);
  const [role, setRole] = useState<AccountRole>();
  const [sortBy, setSortBy] = useState<(typeof accountSortFields)[number]>('createdAt');
  const [status, setStatus] = useState<AccountStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [operation, setOperation] = useState<Operation>();
  const query = useAccounts({
    accountType: admins ? 'admin' : 'user',
    role,
    sortBy,
    status: status || undefined,
    search: search || undefined,
    page,
  });
  const pagination = query.data?.meta?.pagination;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });
  const canCreate = permissions.includes(admins ? 'admins:create' : 'users:create');

  return (
    <div className='gap-section grid min-w-0'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div className='grid gap-1.5'>
          <h1 className='text-3xl font-semibold tracking-tight'>{t(admins ? 'admins' : 'users')}</h1>
          <p className='text-muted-foreground text-sm'>{t(admins ? 'adminsDescription' : 'usersDescription')}</p>
        </div>
        {canCreate && (
          <Button type='button' onClick={() => setOperation({ kind: 'create' })}>
            <PlusIcon aria-hidden='true' /> {t(admins ? 'createAdmin' : 'createUser')}
          </Button>
        )}
      </header>
      <Card className='min-w-0 gap-0 py-0 shadow-none'>
        <CardContent className='p-panel grid min-w-0 gap-4'>
          <form
            className='flex flex-wrap items-end gap-3'
            onSubmit={(event) => {
              event.preventDefault();
              const term = new FormData(event.currentTarget).get('search');
              if (typeof term === 'string') {
                setSearch(term.trim());
                setPage(1);
              }
            }}
          >
            <div className='grid min-w-0 grow gap-2 sm:max-w-md'>
              <Label htmlFor='accounts-search'>{t('searchLabel')}</Label>
              <div className='flex gap-2'>
                <Input id='accounts-search' type='search' name='search' maxLength={100} />
                <Button type='submit' variant='outline'>
                  <SearchIcon aria-hidden='true' /> {t('search')}
                </Button>
              </div>
            </div>
            {admins && (
              <div className='grid gap-2'>
                <Label htmlFor='accounts-role'>{t('role')}</Label>
                <NativeSelect
                  id='accounts-role'
                  value={role ?? ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    setRole(value === 'ADMIN' || value === 'SUPER_ADMIN' ? value : undefined);
                    setPage(1);
                  }}
                >
                  <NativeSelectOption value=''>{t('allAdminRoles')}</NativeSelectOption>
                  <NativeSelectOption value='ADMIN'>{t('roleNames.ADMIN')}</NativeSelectOption>
                  <NativeSelectOption value='SUPER_ADMIN'>{t('roleNames.SUPER_ADMIN')}</NativeSelectOption>
                </NativeSelect>
              </div>
            )}
            <div className='grid gap-2'>
              <Label htmlFor='accounts-status'>{t('status')}</Label>
              <NativeSelect
                id='accounts-status'
                value={status}
                onChange={(event) => {
                  const value = accountStatuses.find((item) => item === event.target.value);
                  setStatus(value ?? '');
                  setPage(1);
                }}
              >
                <NativeSelectOption value=''>{t('allCurrent')}</NativeSelectOption>
                {accountStatuses.map((item) => (
                  <NativeSelectOption key={item} value={item}>
                    {t(`statusNames.${item}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className='grid gap-2'>
              <Label htmlFor='accounts-sort'>{t('sortAccounts')}</Label>
              <NativeSelect
                id='accounts-sort'
                value={sortBy}
                onChange={(event) => {
                  const field = accountSortFields.find((item) => item === event.target.value);
                  if (field) {
                    setSortBy(field);
                    setPage(1);
                  }
                }}
              >
                {accountSortFields.map((field) => (
                  <NativeSelectOption key={field} value={field}>
                    {t(field)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </form>
          {query.isPending && <AdminLoading />}
          {query.isError && (
            <AdminError
              error={query.error}
              retry={() => {
                void query.refetch();
              }}
            />
          )}
          {query.data?.data.length === 0 && (
            <p className='p-panel text-muted-foreground rounded-lg border border-dashed text-sm' role='status'>
              {t('emptyAccounts')}
            </p>
          )}
          {query.data && query.data.data.length > 0 && (
            <div className='min-w-0 rounded-lg border'>
              <Table>
                <TableHeader>
                  <TableRow className='bg-muted/50'>
                    <TableHead scope='col' className='pl-3'>
                      {t('account')}
                    </TableHead>
                    <TableHead scope='col'>{t('status')}</TableHead>
                    {admins && <TableHead scope='col'>{t('role')}</TableHead>}
                    {accountSortFields.map((field) => (
                      <TableHead key={field} scope='col' aria-sort={field === sortBy ? 'descending' : undefined}>
                        {t(field)}
                      </TableHead>
                    ))}
                    <TableHead scope='col' className='pr-3 text-right'>
                      {t('actions')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.data.map((row) => {
                    const actions = actionsFor(row, self, permissions);
                    return (
                      <TableRow key={row.id}>
                        <TableCell className='pl-3'>
                          <p className='max-w-64 font-medium break-all whitespace-normal'>{row.fullName}</p>
                          <p className='text-muted-foreground max-w-64 break-all whitespace-normal'>{row.email}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.status === 'ACTIVE' ? 'secondary' : 'outline'}>
                            {t(`statusNames.${row.status}`)}
                          </Badge>
                        </TableCell>
                        {admins && <TableCell>{t(`roleNames.${row.role}`)}</TableCell>}
                        {accountSortFields.map((field) => (
                          <TableCell key={field} className='tabular-nums'>
                            {row[field] ? (
                              <time dateTime={row[field]}>{date.format(new Date(row[field]))}</time>
                            ) : (
                              <span className='text-muted-foreground'>{t('noSignIn')}</span>
                            )}
                          </TableCell>
                        ))}
                        <TableCell className='pr-3 text-right'>
                          {(actions.length > 0 || permissions.includes('audit:read')) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant='ghost' size='icon' aria-label={t('menu', { name: row.fullName })}>
                                  <EllipsisIcon aria-hidden='true' />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align='end'>
                                {permissions.includes('audit:read') && (
                                  <DropdownMenuItem asChild>
                                    <Link
                                      href={{ pathname: ROUTES.AUDIT_LOGS, query: { targetId: row.id } }}
                                      prefetch={false}
                                    >
                                      {t('audit.viewHistory')}
                                    </Link>
                                  </DropdownMenuItem>
                                )}
                                {actions.map((action) => (
                                  <DropdownMenuItem
                                    key={action}
                                    onSelect={() => setOperation({ kind: action, target: row })}
                                  >
                                    {t(action)}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {pagination && (
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <p className='text-muted-foreground text-sm' aria-live='polite'>
                {t('totalAccounts', { total: pagination.totalItems })}
                {pagination.totalItems > 0 && <span className='ml-2'>{t('accountTimeZone')}</span>}
              </p>
              {(pagination.totalPages > 1 || page > 1) && (
                <div className='flex flex-wrap items-center gap-2'>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    {t('previous')}
                  </Button>
                  <span className='text-sm tabular-nums'>
                    {t('page', { page, total: Math.max(1, pagination.totalPages) })}
                  </span>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage(page + 1)}
                  >
                    {t('next')}
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      {operation && <AccountDialog operation={operation} admins={admins} onClose={() => setOperation(undefined)} />}
    </div>
  );
}
