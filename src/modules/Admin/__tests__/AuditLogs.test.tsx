import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuditDetail } from '@/api/admin/audit';
import { requestInternal } from '@/api/axios';
import { messages } from '@/messages';
import { useSessionStore } from '@/stores';
import { AuditLogs } from '../AuditLogs';

vi.mock('@/api/axios', () => ({ requestInternal: { get: vi.fn() } }));
vi.mock('@/hooks', () => import('@/hooks/useTranslations'));

const get = vi.mocked(requestInternal.get);
const id = '11111111-1111-4111-8111-111111111111';
const event: AuditDetail = {
  id,
  createdAt: '2026-12-02T17:05:00Z',
  group: 'security',
  action: 'REFRESH_REUSE_DETECTED',
  actor: null,
  target: { id, name: 'Linh', nameSource: 'current' },
  createdRole: null,
  affectedCount: 0,
  affectedIds: [],
  changes: [],
  reason: null,
  requestId: 'request-123',
};
const envelope = (data: unknown) => ({ data: { data, meta: null } });

function mount(initialTargetId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale='en' timeZone='Asia/Bangkok' messages={messages.en}>
        <AuditLogs initialTargetId={initialTargetId} />
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  get.mockReset();
  useSessionStore.setState({ permissions: ['audit:read'], requiresPasswordChange: false });
});
afterEach(() => useSessionStore.getState().clearSession());

describe('audit history', () => {
  it('opens the account history with its target filter and clears that scope on reset', async () => {
    get.mockResolvedValue(envelope({ items: [], nextCursor: null }));
    mount(id);
    expect(await screen.findByText('No events match these filters.')).toBeVisible();
    expect(get.mock.calls[0]?.[1]?.params).toMatchObject({ targetId: id });
    fireEvent.click(screen.getByText('Filters'));
    expect(screen.getByLabelText('Target account ID')).toHaveValue(id);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('No events recorded.')).toBeVisible();
    expect(screen.getByLabelText('Target account ID')).toHaveValue('');
    expect(get.mock.calls.at(-1)?.[1]?.params).not.toHaveProperty('targetId');
  });
  it('shows the associated account without attributing token reuse and requests details only when expanded', async () => {
    get.mockResolvedValueOnce(envelope({ items: [event], nextCursor: null })).mockResolvedValueOnce(envelope(event));
    mount();
    expect(await screen.findByText('Refresh token reuse detected', { selector: 'strong' })).toBeVisible();
    expect(screen.getByText('Unidentified')).toBeVisible();
    expect(screen.getByText('Associated account')).toBeVisible();
    expect(screen.getByText('Current name')).toBeVisible();
    expect(get).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(await screen.findByText('request-123')).toBeVisible();
    expect(get.mock.calls[1]?.[0]).toBe(`/v1/admin/audit-logs/${id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));
    expect(screen.queryByText('request-123')).toBeNull();
  });

  it('uses inclusive Bangkok dates, rejects invalid IDs and clears the cursor when applying filters', async () => {
    get
      .mockResolvedValueOnce(envelope({ items: [], nextCursor: 'page2' }))
      .mockResolvedValue(envelope({ items: [], nextCursor: null }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await waitFor(() => expect(get.mock.calls.at(-1)?.[1]?.params).toMatchObject({ cursor: 'page2' }));
    fireEvent.click(screen.getByText('Filters'));
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-12-02' } });
    fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2026-12-02' } });
    fireEvent.change(screen.getByLabelText('Actor ID'), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid account UUID.');
    expect(get).toHaveBeenCalledTimes(2);
    fireEvent.change(screen.getByLabelText('Actor ID'), { target: { value: id } });
    fireEvent.change(screen.getByLabelText('Event group'), { target: { value: 'management' } });
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'USER_CREATED' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(get.mock.calls.at(-1)?.[1]?.params).toMatchObject({
        group: 'management',
        action: 'USER_CREATED',
        actorId: id,
        cursor: undefined,
        from: '2026-12-01T17:00:00.000Z',
        to: '2026-12-02T17:00:00.000Z',
      })
    );
    expect(await screen.findByText('No events match these filters.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByLabelText('From date')).toHaveValue('');
    expect(await screen.findByText('No events recorded.')).toBeVisible();
  });

  it('renders the translated failure state and retries on demand', async () => {
    get
      .mockRejectedValueOnce({ code: 'BACKEND_UNAVAILABLE' })
      .mockResolvedValueOnce(envelope({ items: [], nextCursor: null }));
    mount();
    expect(await screen.findByText('The admin service is unavailable. Try again.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No events recorded.')).toBeVisible();
  });
});
