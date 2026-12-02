'use client';

import {
  ChartNoAxesColumnIcon,
  ClipboardListIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShieldIcon,
  UsersIcon,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { refreshSession, signOut } from '@/api/admin';
import { LanguageSwitcher, ThemeSwitcher } from '@/components/layouts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { ROUTES } from '@/constants/routes';
import { useTranslations } from '@/hooks';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useSessionStore } from '@/stores';
import { AdminError, AdminLoading } from './Feedback';

const groups = ['overview', 'management', 'tracking', 'account'] as const;
const navigation = [
  {
    group: 'overview',
    href: ROUTES.DASHBOARD,
    label: 'dashboard',
    Icon: LayoutDashboardIcon,
    permission: 'dashboard:read',
  },
  { group: 'management', href: ROUTES.USERS, label: 'users', Icon: UsersIcon, permission: 'users:read' },
  { group: 'management', href: ROUTES.ADMINS, label: 'admins', Icon: ShieldCheckIcon, permission: 'admins:read' },
  { group: 'management', href: ROUTES.ROLES, label: 'roles', Icon: ShieldIcon, permission: 'roles:read' },
  {
    group: 'tracking',
    href: ROUTES.USER_TRACKING,
    label: 'userTracking',
    Icon: ChartNoAxesColumnIcon,
    permission: 'users:read',
  },
  { group: 'tracking', href: ROUTES.AUDIT_LOGS, label: 'auditLogs', Icon: ClipboardListIcon, permission: 'audit:read' },
  { group: 'account', href: ROUTES.SETTINGS, label: 'settings', Icon: SettingsIcon },
] as const;

function AdminMenu({ pathname }: { pathname: string }) {
  const { t } = useTranslations('admin');
  const permissions = useSessionStore((state) => state.permissions);
  const { setOpenMobile } = useSidebar();

  return (
    <nav aria-label={t('title')}>
      {groups.map((group) => {
        const items = navigation.filter(
          (item) => item.group === group && (!('permission' in item) || permissions.includes(item.permission))
        );
        if (!items.length) return null;
        return (
          <SidebarGroup key={group}>
            <SidebarGroupLabel id={`nav-${group}`}>{t(`navGroups.${group}`)}</SidebarGroupLabel>
            <SidebarMenu aria-labelledby={`nav-${group}`}>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={pathname === item.href}>
                    <Link
                      href={item.href}
                      aria-current={pathname === item.href ? 'page' : undefined}
                      onClick={() => setOpenMobile(false)}
                    >
                      <item.Icon aria-hidden='true' />
                      <span>{t(item.label)}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useTranslations('admin');
  const pathname = usePathname();
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const status = useSessionStore((state) => state.status);
  const needsPassword = useSessionStore((state) => state.requiresPasswordChange);
  const permissions = useSessionStore((state) => state.permissions);
  const [sessionError, setSessionError] = useState<unknown>();
  const [logoutError, setLogoutError] = useState<unknown>();
  const [loggingOut, setLoggingOut] = useState(false);
  const signingIn = pathname === ROUTES.SIGN_IN;

  const restore = () => {
    setSessionError(undefined);
    void refreshSession().catch((error: unknown) => setSessionError(error));
  };

  useEffect(() => {
    if (status === 'waiting') {
      let active = true;
      void refreshSession().catch((error: unknown) => {
        if (active) setSessionError(error);
      });
      return () => {
        active = false;
      };
    }
    if (!user && !signingIn) router.replace(ROUTES.SIGN_IN);
    else if (user && needsPassword && pathname !== ROUTES.SETTINGS) router.replace(ROUTES.SETTINGS);
    else if (user && signingIn) router.replace(ROUTES.DASHBOARD);
  }, [needsPassword, pathname, router, signingIn, status, user]);

  const switches = (
    <div className='flex shrink-0 items-center gap-2'>
      <LanguageSwitcher />
      <ThemeSwitcher />
    </div>
  );

  if (status === 'waiting' || !user || signingIn) {
    let content: ReactNode = (
      <div className='w-full'>
        <AdminLoading />
      </div>
    );
    if (!user && signingIn) content = children;
    else if (sessionError != null) content = <AdminError error={sessionError} retry={restore} />;
    return (
      <main className='bg-muted/40 p-page-gutter flex min-h-svh flex-col'>
        <div className='self-end'>{switches}</div>
        <div className='m-auto grid w-full max-w-md place-items-center py-8'>{content}</div>
      </main>
    );
  }

  const target = navigation.find((item) => item.href === pathname);
  const forbidden = target && 'permission' in target && !permissions.includes(target.permission);
  let content = children;
  if (needsPassword && pathname !== ROUTES.SETTINGS) content = <AdminLoading />;
  else if (forbidden) {
    content = (
      <div className='grid justify-items-start gap-4'>
        <h1>{t('noAccess')}</h1>
        <Button asChild>
          <Link href={ROUTES.DASHBOARD}>{t('goDashboard')}</Link>
        </Button>
      </div>
    );
  }
  const logout = async () => {
    setLoggingOut(true);
    setLogoutError(undefined);
    try {
      await signOut();
    } catch (error) {
      setLogoutError(error);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <SidebarProvider className='bg-muted/25'>
      {!needsPassword && (
        <Sidebar>
          <SidebarHeader className='p-4'>
            <Link href={ROUTES.DASHBOARD} className='flex items-center gap-2 rounded-md font-semibold'>
              <span className='bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg'>
                <ShieldCheckIcon className='size-4' aria-hidden='true' />
              </span>
              {t('title')}
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <AdminMenu pathname={pathname} />
          </SidebarContent>
          <SidebarFooter className='border-t p-4'>
            <p className='truncate text-sm font-medium'>{user.fullName}</p>
            <p className='text-muted-foreground truncate text-xs'>{user.email}</p>
          </SidebarFooter>
        </Sidebar>
      )}
      <SidebarInset className='bg-muted/25 min-w-0'>
        <header className='bg-background px-page-gutter flex min-h-16 flex-wrap items-center gap-2 border-b py-2'>
          {!needsPassword && <SidebarTrigger />}
          <Badge variant='secondary'>{t(`roleNames.${user.role}`)}</Badge>
          <div className='ml-auto flex flex-wrap items-center gap-2'>
            {switches}
            <Button
              type='button'
              variant='ghost'
              size='sm'
              disabled={loggingOut}
              onClick={() => {
                void logout();
              }}
            >
              <LogOutIcon aria-hidden='true' /> {t('signOut')}
            </Button>
          </div>
        </header>
        <div className='px-page-gutter py-section grid w-full max-w-screen-2xl min-w-0 gap-4 self-center'>
          {logoutError != null && <AdminError error={logoutError} />}
          {content}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
