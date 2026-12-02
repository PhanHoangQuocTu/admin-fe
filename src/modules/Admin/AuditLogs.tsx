'use client';

import { ChevronDownIcon, ListFilterIcon, RefreshCwIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { z } from 'zod';

import {
  AUDIT_ACTIONS,
  type AuditDetail,
  type AuditFilters,
  type AuditSummary,
  useAuditLog,
  useAuditLogs,
} from '@/api/admin/audit';
import { Button } from '@/components/ui/button';
import { accountStatuses as statuses, roles } from '@/api/admin/schema';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useTranslations } from '@/hooks';
import { useSessionStore } from '@/stores';
import { AdminError, AdminLoading } from './Feedback';

const fields = ['fullName', 'email', 'role', 'status'] as const;
const reasons = ['INVALID_CREDENTIALS', 'ACCOUNT_INACTIVE', 'ACCOUNT_ARCHIVED'] as const;

function AuditFilterForm({
  apply,
  activeCount,
  initialTargetId,
}: {
  apply: (filters: AuditFilters) => void;
  activeCount: number;
  initialTargetId?: string;
}) {
  const { t } = useTranslations('admin');
  const [error, setError] = useState<'rangeInvalid' | 'invalidId'>();
  const [selectedGroup, setSelectedGroup] = useState('');
  const [targetId, setTargetId] = useState(initialTargetId ?? '');
  const actions = AUDIT_ACTIONS.filter(
    (action) => !selectedGroup || (action.startsWith('USER_') ? 'management' : 'security') === selectedGroup
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const from = value('from');
    const to = value('to');
    if (from && to && from > to) {
      setError('rangeInvalid');
      form.querySelector<HTMLInputElement>('[name=to]')?.focus();
      return;
    }
    for (const key of ['actorId', 'targetId']) {
      if (value(key) && !z.uuid().safeParse(value(key)).success) {
        setError('invalidId');
        form.querySelector<HTMLInputElement>(`[name=${key}]`)?.focus();
        return;
      }
    }
    setError(undefined);
    const group = value('group');
    const action = AUDIT_ACTIONS.find((item) => item === value('action'));
    apply({
      group: group === 'management' || group === 'security' ? group : undefined,
      action,
      actorId: value('actorId') || undefined,
      targetId: value('targetId') || undefined,
      from: from ? new Date(`${from}T00:00:00+07:00`).toISOString() : undefined,
      // The end date includes its whole Bangkok calendar day. The API's upper bound is exclusive.
      to: to ? new Date(Date.parse(`${to}T00:00:00+07:00`) + 86_400_000).toISOString() : undefined,
    });
  }

  return (
    <details className='bg-card rounded-xl border'>
      <summary className='focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium focus-visible:ring-2 [&::-webkit-details-marker]:hidden'>
        <ListFilterIcon className='size-4' aria-hidden='true' />
        {t('audit.filters')}
        {activeCount > 0 && <span className='text-muted-foreground'>({activeCount})</span>}
        <ChevronDownIcon aria-hidden='true' className='ml-auto size-4 in-open:rotate-180' />
      </summary>
      <form
        onSubmit={submit}
        onReset={() => {
          setError(undefined);
          setSelectedGroup('');
          setTargetId('');
          apply({});
        }}
        className='grid gap-4 border-t p-4'
      >
        <div className='grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3'>
          <div className='grid min-w-0 gap-2 [&>[data-slot=native-select-wrapper]]:w-full'>
            <Label htmlFor='audit-group'>{t('audit.group')}</Label>
            <NativeSelect
              id='audit-group'
              name='group'
              className='h-control'
              onChange={(event) => setSelectedGroup(event.target.value)}
            >
              <NativeSelectOption value=''>{t('audit.allGroups')}</NativeSelectOption>
              {(['management', 'security'] as const).map((group) => (
                <NativeSelectOption key={group} value={group}>
                  {t(`audit.groups.${group}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className='grid min-w-0 gap-2 [&>[data-slot=native-select-wrapper]]:w-full'>
            <Label htmlFor='audit-action'>{t('audit.action')}</Label>
            <NativeSelect key={selectedGroup} id='audit-action' name='action' className='h-control'>
              <NativeSelectOption value=''>{t('audit.allActions')}</NativeSelectOption>
              {actions.map((action) => (
                <NativeSelectOption key={action} value={action}>
                  {t(`audit.actions.${action}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          {(['from', 'to', 'actorId', 'targetId'] as const).map((key) => {
            const date = key === 'from' || key === 'to';
            return (
              <div key={key} className='grid min-w-0 gap-2'>
                <Label htmlFor={`audit-${key}`}>{t(`audit.${key}`)}</Label>
                <Input
                  id={`audit-${key}`}
                  name={key}
                  {...(key === 'targetId'
                    ? { value: targetId, onChange: (event) => setTargetId(event.target.value) }
                    : {})}
                  type={date ? 'date' : 'text'}
                  autoComplete='off'
                  spellCheck={false}
                  aria-describedby={date ? 'audit-zone' : 'audit-uuid'}
                />
              </div>
            );
          })}
        </div>
        <div className='text-muted-foreground text-xs'>
          <span id='audit-zone'>{t('audit.dates')}</span> <span id='audit-uuid'>{t('audit.uuidHint')}</span>
        </div>
        {error && (
          <p className='text-destructive text-sm' role='alert'>
            {t(`audit.${error}`)}
          </p>
        )}
        <div className='flex flex-wrap gap-2'>
          <Button type='submit'>{t('audit.apply')}</Button>
          <Button variant='outline' type='reset'>
            {t('audit.reset')}
          </Button>
        </div>
      </form>
    </details>
  );
}

function AccountName({ account, fallback }: { account: AuditSummary['actor']; fallback: string }) {
  const { t } = useTranslations('admin');
  if (!account) return <span className='text-muted-foreground'>{fallback}</span>;
  return (
    <span className='grid min-w-0 gap-0.5 wrap-anywhere'>
      <span className={account.name ? undefined : 'font-mono text-xs'}>{account.name ?? account.id}</span>
      {account.name && account.nameSource && (
        <small className='text-muted-foreground'>{t(`audit.${account.nameSource}`)}</small>
      )}
    </span>
  );
}

function EventDetails({ event }: { event: AuditDetail }) {
  const { t } = useTranslations('admin');
  const value = (field: string, raw: string | null) => {
    if (raw === null) return t('audit.none');
    const role = field === 'role' && roles.find((item) => item === raw);
    if (role) return t(`roleNames.${role}`);
    const status = field === 'status' && statuses.find((item) => item === raw);
    return status ? t(`statusNames.${status}`) : raw;
  };
  const reasonCode = event.action === 'LOGIN_FAILURE' && reasons.find((item) => item === event.reason);
  const facts = [
    [t('audit.eventId'), event.id],
    [t('audit.requestId'), event.requestId],
    [t('audit.actorId'), event.actor?.id],
    [t('audit.targetId'), event.target?.id],
    [t('audit.reason'), reasonCode ? t(`audit.reasons.${reasonCode}`) : event.reason],
  ];
  return (
    <div className='bg-muted/35 grid gap-5 rounded-lg p-4 text-sm'>
      {event.changes.length > 0 && (
        <div>
          <h3 className='mb-2 font-medium'>{t('audit.changes')}</h3>
          <div className='grid gap-3'>
            {event.changes.map((change) => {
              const field = fields.find((item) => item === change.field);
              return (
                <div key={change.field} className='grid gap-2 border-t pt-3 sm:grid-cols-[1fr_2fr_2fr]'>
                  <strong className='font-medium'>{field ? t(field) : change.field}</strong>
                  {(['before', 'after'] as const).map((stage) => (
                    <div key={stage} className='grid min-w-0 content-start gap-1'>
                      <span className='text-muted-foreground text-xs'>{t(`audit.${stage}`)}</span>
                      <span className='wrap-anywhere'>{value(change.field, change[stage])}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <dl className='grid min-w-0 gap-4 sm:grid-cols-2'>
        {facts.map(
          ([label, content]) =>
            content && (
              <div key={label} className='min-w-0'>
                <dt className='text-muted-foreground text-xs'>{label}</dt>
                <dd className='mt-1 wrap-anywhere'>{content}</dd>
              </div>
            )
        )}
      </dl>
      {!event.target && event.affectedIds.length > 0 && (
        <div>
          <h3 className='mb-2 font-medium'>{t('audit.affectedIds')}</h3>
          <ul className='grid gap-1 font-mono text-xs wrap-anywhere'>
            {event.affectedIds.map((id) => (
              <li key={id}>{id}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function AuditHistory({ initialTargetId }: { initialTargetId?: string }) {
  const { t, locale } = useTranslations('admin');
  const [filters, setFilters] = useState<AuditFilters>({ targetId: initialTargetId });
  const [cursors, setCursors] = useState<string[]>([]);
  const [selectedId, select] = useState<string | null>(null);
  const query = useAuditLogs({ ...filters, cursor: cursors.at(-1) });
  const detail = useAuditLog(selectedId);
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Bangkok',
    dateStyle: 'medium',
    timeStyle: 'medium',
    hourCycle: 'h23',
  });
  const count = Object.values(filters).filter(Boolean).length;
  const apply = (next: AuditFilters) => {
    if (filters.targetId !== next.targetId) {
      const url = new URL(window.location.href);
      if (next.targetId) url.searchParams.set('targetId', next.targetId);
      else url.searchParams.delete('targetId');
      window.history.replaceState(window.history.state, '', url);
    }
    setFilters(next);
    setCursors([]);
    select(null);
  };
  const nextCursor = query.data?.nextCursor;
  return (
    <div className='@container grid min-w-0 gap-5'>
      <header className='flex flex-wrap items-start justify-between gap-4 border-b pb-5'>
        <div className='grid gap-1.5'>
          <h1 className='text-3xl font-semibold tracking-tight'>{t('auditLogs')}</h1>
          <p className='text-muted-foreground text-sm'>{t('audit.description')}</p>
        </div>
        <Button
          type='button'
          variant='outline'
          onClick={() => {
            void query.refetch();
          }}
          disabled={query.isFetching}
        >
          <RefreshCwIcon aria-hidden='true' />
          {t('audit.refresh')}
        </Button>
      </header>
      <AuditFilterForm apply={apply} activeCount={count} initialTargetId={initialTargetId} />
      {filters.targetId && (
        <p className='text-muted-foreground flex flex-wrap items-baseline gap-x-2 text-sm'>
          {t('audit.targetId')} <code className='text-foreground wrap-anywhere'>{filters.targetId}</code>
        </p>
      )}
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
        <section aria-labelledby='audit-events' className='bg-card min-w-0 rounded-xl border'>
          <div className='flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3'>
            <h2 id='audit-events' className='font-semibold'>
              {t('audit.events')}
            </h2>
            <span className='text-muted-foreground text-xs'>{t('audit.time')}</span>
          </div>
          {query.data.items.length === 0 ? (
            <p role='status' className='text-muted-foreground px-4 py-10 text-center text-sm'>
              {t(count ? 'audit.emptyFiltered' : 'audit.empty')}
            </p>
          ) : (
            <ul className='divide-y'>
              {query.data.items.map((item) => {
                const open = selectedId === item.id;
                const role = roles.find((option) => option === item.createdRole);
                return (
                  <li key={item.id} className='grid min-w-0 gap-3 p-4'>
                    <div className='grid min-w-0 gap-x-4 gap-y-3 text-sm @3xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)_auto] @3xl:items-start'>
                      <div className='grid min-w-0 gap-1'>
                        <span className='text-muted-foreground text-xs'>{t(`audit.groups.${item.group}`)}</span>
                        <strong className='font-semibold'>
                          {item.action === 'USER_CREATED' && role
                            ? t(role === 'LEARNER' ? 'audit.learnerCreated' : 'audit.adminCreated')
                            : t(`audit.actions.${item.action}`)}
                        </strong>
                        <time className='text-muted-foreground text-xs tabular-nums' dateTime={item.createdAt}>
                          {date.format(new Date(item.createdAt))}
                        </time>
                        {item.createdRole && (
                          <span className='text-muted-foreground text-xs'>
                            {t('audit.createdRole')} · {role ? t(`roleNames.${role}`) : item.createdRole}
                          </span>
                        )}
                      </div>
                      <dl className='grid min-w-0 grid-cols-2 gap-x-4 @3xl:col-span-2'>
                        <div className='min-w-0'>
                          <dt className='text-muted-foreground mb-1 text-xs'>{t('audit.actor')}</dt>
                          <dd>
                            <AccountName
                              account={item.actor}
                              fallback={t(
                                item.action === 'LOGIN_FAILURE' || item.action === 'REFRESH_REUSE_DETECTED'
                                  ? 'audit.unknown'
                                  : 'audit.none'
                              )}
                            />
                          </dd>
                        </div>
                        <div className='min-w-0'>
                          <dt className='text-muted-foreground mb-1 text-xs'>
                            {t(item.action === 'REFRESH_REUSE_DETECTED' ? 'audit.associated' : 'audit.target')}
                          </dt>
                          <dd>
                            {item.target || !item.affectedCount ? (
                              <AccountName account={item.target} fallback={t('audit.none')} />
                            ) : (
                              t('audit.affected', { count: item.affectedCount })
                            )}
                          </dd>
                        </div>
                      </dl>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        className='w-fit justify-self-start'
                        aria-expanded={open}
                        aria-controls={`details-${item.id}`}
                        onClick={() => select(open ? null : item.id)}
                      >
                        {t(open ? 'audit.hide' : 'audit.show')}
                        <ChevronDownIcon aria-hidden='true' className={open ? 'rotate-180' : undefined} />
                      </Button>
                    </div>
                    <div id={`details-${item.id}`} hidden={!open}>
                      {open && detail.isPending && <AdminLoading />}
                      {open && detail.isError && (
                        <AdminError
                          error={detail.error}
                          retry={() => {
                            void detail.refetch();
                          }}
                        />
                      )}
                      {open && detail.data && <EventDetails event={detail.data} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {(cursors.length > 0 || nextCursor) && (
            <div className='flex flex-wrap items-center justify-end gap-2 border-t p-3'>
              <span className='text-muted-foreground mr-auto text-sm' aria-live='polite'>
                {t('audit.page', { page: cursors.length + 1 })}
              </span>
              <Button
                variant='outline'
                size='sm'
                disabled={!cursors.length}
                onClick={() => {
                  select(null);
                  setCursors(cursors.slice(0, -1));
                }}
              >
                {t('previous')}
              </Button>
              <Button
                variant='outline'
                size='sm'
                disabled={!nextCursor}
                onClick={() => {
                  if (nextCursor) {
                    select(null);
                    setCursors([...cursors, nextCursor]);
                  }
                }}
              >
                {t('next')}
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function AuditLogs({ initialTargetId }: { initialTargetId?: string } = {}) {
  const session = useSessionStore((state) => state.sessionRevision);
  return <AuditHistory key={`${session}:${initialTargetId ?? ''}`} initialTargetId={initialTargetId} />;
}
