export const ROUTES = {
  HOME: '/',
  HEALTH: '/health',
  SIGN_IN: '/auth',
  DASHBOARD: '/dashboard',
  USERS: '/users',
  USER_TRACKING: '/user-tracking',
  AUDIT_LOGS: '/audit-logs',
  ADMINS: '/admins',
  ROLES: '/roles',
  SETTINGS: '/settings',
} as const;

/** Routes listed in `sitemap.xml`. Operational pages (e.g. health) are left out on purpose. */
export const INDEXABLE_ROUTES: string[] = [];

/**
 * Replace `:param` placeholders of a route.
 * @example buildRoute('/users/:id', { id: 1 }) // '/users/1'
 */
export const buildRoute = (route: string, params: Record<string, string | number> = {}): string =>
  Object.entries(params).reduce(
    (path, [key, value]) => path.replace(`:${key}`, encodeURIComponent(String(value))),
    route
  );
