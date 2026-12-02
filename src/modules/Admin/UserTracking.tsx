'use client';

import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import { useUserTracking } from '@/api/admin';
import type { TrackingWindow } from '@/api/admin/type';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useTranslations } from '@/hooks';
import { AdminError, AdminLoading } from './Feedback';

const WINDOWS = [30, 60] as const;
const FIVE_MINUTES_MS = 5 * 60_000;

interface TrackingChartProps {
  title: string;
  description: string;
  total: string;
  seriesLabel: string;
  color: string;
  points: { at: string; count: number }[];
  formatTick: (value: string) => string;
  formatTooltip: (value: string) => string;
}

function TrackingChart({
  title,
  description,
  total,
  seriesLabel,
  color,
  points,
  formatTick,
  formatTooltip,
}: TrackingChartProps) {
  return (
    <Card className='min-w-0 gap-3 shadow-none'>
      <CardHeader className='gap-1.5'>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <p className='mt-1 text-3xl font-semibold tracking-tight tabular-nums'>{total}</p>
      </CardHeader>
      <CardContent>
        <ChartContainer className='aspect-auto h-52 w-full' config={{ count: { label: seriesLabel, color } }}>
          <BarChart accessibilityLayer aria-label={title} data={points} margin={{ top: 4, right: 4, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey='at'
              tickLine={false}
              axisLine={false}
              minTickGap={16}
              tickMargin={8}
              tickFormatter={formatTick}
            />
            <YAxis
              width={32}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              domain={[0, (max: number) => Math.max(1, max)]}
            />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={(value) => formatTooltip(String(value))} />} />
            <Bar dataKey='count' fill='var(--color-count)' radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function UserTracking() {
  const { t, locale } = useTranslations('admin');
  const [minutes, setMinutes] = useState<TrackingWindow>(30);
  const report = useUserTracking(minutes);
  const data = report.data;
  const timeZone = data?.timeZone;
  const number = new Intl.NumberFormat(locale);
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dateTime = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'medium', timeStyle: 'short' });
  const day = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
  const fullDay = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', dateStyle: 'long' });

  return (
    <div className='gap-section grid min-w-0'>
      <header className='flex flex-wrap items-start justify-between gap-4 border-b pb-5'>
        <div className='grid gap-1.5'>
          <h1 className='text-3xl font-semibold tracking-tight'>{t('userTracking')}</h1>
          {data && (
            <time dateTime={data.asOf} className='text-muted-foreground text-sm'>
              {t('tracking.updated', { time: time.format(new Date(data.asOf)) })}
            </time>
          )}
        </div>
        <div role='group' aria-label={t('tracking.windowLabel')} className='flex flex-wrap gap-2'>
          {WINDOWS.map((window) => (
            <Button
              key={window}
              type='button'
              size='sm'
              variant={minutes === window ? 'default' : 'outline'}
              aria-pressed={minutes === window}
              onClick={() => setMinutes(window)}
            >
              {t(`tracking.window${window}`)}
            </Button>
          ))}
        </div>
      </header>

      {report.isPending && <AdminLoading />}
      {report.isError && (
        <AdminError
          error={report.error}
          retry={() => {
            void report.refetch();
          }}
        />
      )}
      {data && (
        <>
          <div className='grid min-w-0 gap-4 xl:grid-cols-2'>
            <TrackingChart
              title={t('tracking.loginTitle')}
              description={t('tracking.loginDescription')}
              total={number.format(data.login.uniqueUsers)}
              seriesLabel={t('tracking.count')}
              color='var(--chart-1)'
              points={data.login.buckets.map(({ startedAt, count }) => ({ at: startedAt, count }))}
              formatTick={(value) => time.format(new Date(value))}
              formatTooltip={(value) =>
                t('tracking.interval', {
                  start: time.format(new Date(value)),
                  end: time.format(new Date(Date.parse(value) + FIVE_MINUTES_MS)),
                })
              }
            />
            <TrackingChart
              title={t('tracking.newUsersTitle')}
              description={t('tracking.newUsersDescription')}
              total={number.format(data.newUsers.reduce((total, point) => total + point.count, 0))}
              seriesLabel={t('tracking.count')}
              color='var(--chart-2)'
              points={data.newUsers.map(({ date, count }) => ({ at: date, count }))}
              formatTick={(value) => day.format(new Date(value))}
              formatTooltip={(value) => fullDay.format(new Date(value))}
            />
          </div>
          <Card className='min-w-0 shadow-none'>
            <CardHeader>
              <CardTitle>
                <h2>{t('tracking.recentTitle')}</h2>
              </CardTitle>
              <CardDescription>{t('tracking.recentDescription')}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.login.recent.length === 0 ? (
                <p className='p-panel text-muted-foreground rounded-lg border border-dashed text-sm'>
                  {t('tracking.recentEmpty')}
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope='col'>{t('account')}</TableHead>
                      <TableHead scope='col'>{t('tracking.signInTime')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.login.recent.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className='max-w-64 whitespace-normal'>
                          <p className='font-medium wrap-anywhere'>{event.fullName}</p>
                          <p className='text-muted-foreground wrap-anywhere'>{event.email}</p>
                        </TableCell>
                        <TableCell>
                          <time dateTime={event.signedInAt}>{dateTime.format(new Date(event.signedInAt))}</time>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
