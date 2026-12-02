# Admin Console Web

`admin-fe` provides sign-in, first-time setup, account management, a role permission matrix, user tracking and account settings. It connects to `admin-be` through same-origin Next.js Route Handlers and uses shadcn/ui components with English and Vietnamese translations.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, `output: 'standalone'`, `proxy.ts`), React 19, TypeScript 7 (strict) |
| UI | Tailwind CSS v4, shadcn/ui (new-york, all 61 components), Radix UI, Base UI, lucide-react, Framer Motion, Recharts, Sonner |
| Data | Axios, TanStack Query v5 and Next.js Route Handlers as the BFF |
| State | Zustand with an in-memory access token and an HttpOnly refresh cookie |
| Forms and validation | React Hook Form, Zod v4, `@hookform/resolvers` |
| Decimal arithmetic | bignumber.js for precision-sensitive decimal calculations |
| i18n | next-intl v4: `en` and `vi`, typed message keys, common client and server translation hooks |
| SEO | Per-page metadata, canonical and hreflang, Open Graph and Twitter images, JSON-LD, sitemap, robots, web manifest |
| Theming | First-party ThemeProvider (light, dark, system, no flash on load) |
| Components workbench | Storybook 10 (`@storybook/nextjs-vite`): theme and locale switchers, a11y addon |
| Quality | Biome (lint and format), Husky, lint-staged, commitlint (Conventional Commits) |
| Testing | Vitest 5, Testing Library, jsdom |
| Ops | Multi-stage Docker image, docker-compose with nginx, GitHub Actions, GitLab CI |

## Quick start

```bash
nvm install                         # Node LTS from .nvmrc
nvm use
npm install --global --ignore-scripts "$(node -p "require('./package.json').packageManager")"
pnpm install --frozen-lockfile

cp .env.example .env.local
pnpm dev                 # http://localhost:3001
pnpm storybook           # http://localhost:6006
```

Start PostgreSQL and `admin-be` using its README. Open [`/auth`](http://localhost:3001/auth) or [`/vi/auth`](http://localhost:3001/vi/auth). On first sign-in, enter your full name, replace the temporary password, and sign in again.

Super administrators can open **Tracking → Audit logs** to review account changes and security events. Filter by date, action, actor ID or target ID. Expand an event to see its request ID and recorded changes. Dates use UTC+7.

## Deployment configuration

- Set `NEXT_PUBLIC_APP_URL` to the public origin and include that origin in `admin-be`'s `APP_CORS_ORIGINS`.
- Set `NEXT_PUBLIC_APP_ENV` and `NEXT_PUBLIC_APP_URL` at build time. Set `ADMIN_API_URL` at runtime to the origin reachable from the Next.js server.
- Keep the admin API prefix `/api/v1` on both apps. The refresh cookie is scoped to `/api/v1/admin/auth`.

## Scripts

| Script | Description |
| --- | --- |
| `pnpm dev` | Development server (Turbopack) |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm lint` / `pnpm lint:fix` | Biome lint |
| `pnpm format:check` / `pnpm format:fix` | Biome format |
| `pnpm type-check` | Generate Next.js route types, then run `tsc --noEmit --incremental false` |
| `pnpm test` / `test:watch` / `test:coverage` | Vitest |
| `pnpm check` | Lint, format check, types and tests |
| `pnpm verify` | Quality checks and production build |
| `pnpm storybook` / `pnpm build-storybook` | Storybook dev server / static build |

## Project structure

```text
src/
├── app/                      # Routes only (thin): layouts, pages, metadata, route handlers
│   ├── [locale]/             # i18n segment: layout, providers, home, health, error, not-found
│   ├── api/                  # BFF route handlers (health and admin resources)
│   ├── manifest.ts, robots.ts, sitemap.ts, icon.svg, apple-icon.tsx, opengraph-image/, twitter-image/
├── api/                      # API layer, one folder per domain
│   ├── axios.ts              # `request` (server -> backend) and `requestInternal` (browser -> BFF)
│   ├── interceptors.ts       # bearer token, single-flight refresh on 401, error normalisation
│   └── health/  admin/       # Request functions, query keys, hooks, models and schemas
├── components/
│   ├── ui/                   # shadcn/ui + a *.stories.tsx next to each component
│   ├── form-field/           # React Hook Form + shadcn field wrappers
│   ├── layouts/              # Header, Footer, MainLayout, LanguageSwitcher, ThemeSwitcher
│   ├── providers/            # QueryClientProvider, ThemeProvider (first-party, no flash)
│   ├── seo/                  # JsonLd
│   ├── common/               # PageHeader, ErrorState, CopyButton
│   └── utilities/            # VStack, HStack, Show, FadeIn, StopPropagation
├── config/                   # fonts, site facts
├── constants/                # const.ts, env.ts (zod-validated), routes.ts
├── enums/                    # enum.ts
├── hooks/                    # generic hooks and barrel (`@/hooks`)
├── i18n/                     # routing, request (namespaces), navigation
├── lib/                      # cn(), seo.ts, og-image.tsx, cookies, validation regex and messages
├── messages/                 # index.ts (registry + locale parity check) and {en,vi}/*.json
├── modules/                  # page-level business UI (Health is the example)
├── stores/                   # Zustand: session, modal
├── styles/globals.css        # Tailwind v4 + shadcn tokens (light and dark)
├── types/                    # type.ts (shared), translation.ts (message typing), additional.d.ts
├── utils/                    # number, date, string, object, array, api-error, common
└── proxy.ts                  # next-intl locale negotiation
.storybook/                   # Storybook config (providers, theme and locale toolbar)
tests/setup.ts                # Vitest setup
docker/                       # Dockerfile and nginx
```

### Conventions

- Shared types live in `type.ts`, enums in `enum.ts`, constants in `const.ts`. Feature types may live next to their code, as in `src/api/admin/type.ts`.
- Components `PascalCase.tsx`, hooks `useCamelCase.ts`, utils `lowercase.ts`. Tests go in `__tests__/`, stories sit next to the component.
- Alias `@/*` maps to `src/*`.
- Commits follow Conventional Commits. Husky applies safe fixes to staged files, verifies the index with `pnpm verify` and checks the commit message. On push, it verifies outgoing revisions. [CONTRIBUTING.md](CONTRIBUTING.md)

## Translations (client and server)

Messages live in `src/messages/<locale>/<namespace>.json` and are registered once in `src/messages/index.ts`. English is the source of truth.

```tsx
// Client Component
import { useTranslations } from '@/hooks';

const { t, locale } = useTranslations('common.actions');
t('retry'); // keys autocomplete after the namespace
t('missing'); // compile error: not a key of "common.actions"

const { t: tAll } = useTranslations(); // no namespace: use the full path
tAll('common.actions.retry');
```

```tsx
// Server Component, generateMetadata, Route Handler
import { useTranslationsServer } from '@/hooks/useTranslationsServer';

const { t } = await useTranslationsServer('health');
const { t } = await useTranslationsServer('health', locale); // inside generateMetadata, pass the locale from params
```

What is enforced, and where:

| Mistake | Caught by |
| --- | --- |
| Unknown namespace or key in `useTranslations(...)` / `t(...)` | `pnpm type-check`, the editor, `next build` |
| A locale is missing a key, or has an extra key, compared with English | Compile error in `src/messages/index.ts` that lists the `missing` / `extra` keys |
| Different ICU placeholders (`{seconds}`) between locales, or empty strings | `pnpm test` (`src/messages/__tests__`) |
| Importing `useTranslations` / `getTranslations` straight from `next-intl` | Biome (`noRestrictedImports`); the wrappers in `src/hooks` are the only allowed place |

The typing lives in `src/types/translation.ts` and does not depend on module augmentation, so every TypeScript version and editor resolves it the same way. `useTranslationsServer` is deliberately **not** exported from the `@/hooks` barrel, so `next-intl/server` never reaches a client bundle.

**Add a key:** add it to `en/<namespace>.json` **and** every other locale; the build fails until all locales match.
**Add a language:** create `src/messages/<locale>/*.json`, register it in `src/messages/index.ts`, and add it to `LOCALES`, `LOCALE_LABELS` and `LOCALE_OG` in `src/i18n/routing.ts`.
**Add a namespace:** create the JSON file for every locale and register it in `src/messages/index.ts`.

URLs use `localePrefix: 'as-needed'`: `/health` for English, `/vi/health` for Vietnamese. Import `Link`, `useRouter` and `usePathname` from `@/i18n/navigation`, not from `next/navigation`. The language switcher does a full page load on purpose (see `useSwitchLanguage`).

> If the editor shows a stale translation error after you edit a JSON file, run **TypeScript: Restart TS Server**. `pnpm type-check` always runs from scratch (`--incremental false`) because incremental builds do not notice JSON changes under TypeScript 7.

## Decimal arithmetic

Use `bignumber.js` for money and other calculations that require decimal precision. Construct values from strings before doing arithmetic; converting an already-rounded JavaScript number cannot recover lost precision. Keep results as `BigNumber` instances or strings until the display or API boundary. Existing number formatting helpers are for display and return ordinary JavaScript numbers or strings.

```ts
import BigNumber from 'bignumber.js';

const amount = new BigNumber('0.1').plus('0.2'); // exactly 0.3
const total = amount.times('3').minus('0.1');
// Configure precision and rounding for each domain; do not change global settings.
const Money = BigNumber.clone({ DECIMAL_PLACES: 2, ROUNDING_MODE: BigNumber.ROUND_HALF_UP });
const share = new Money(total).dividedBy('3').toFixed(2); // '0.27'
```

Division may require rounding, and the required scale and rounding mode depend on the domain. Validate input and reject division by zero before calculating. Avoid converting to `number` when values may exceed its safe range or when subsequent exact arithmetic is required.

## SEO

Everything is wired once and reused by every page:

- **Per-page metadata:** `buildMetadata()` in `src/lib/seo.ts` returns title, description, canonical URL, hreflang alternates (with `x-default`), Open Graph, Twitter and robots. Use it from `generateMetadata`. See `src/app/[locale]/page.tsx` and `src/app/[locale]/health/page.tsx`.
- **Title template:** the locale layout sets `%s | Site name`; pass `{ absolute }` to skip it.
- **Open Graph and Twitter images:** `src/app/opengraph-image/route.tsx` and `src/app/twitter-image/route.tsx` render a 1200x630 image with `next/og` outside `[locale]`.
- **Structured data:** `<JsonLd>` renders `WebSite` (layout) and `BreadcrumbList` (health page) from the builders in `src/lib/seo.ts`.
- **Crawling:** `sitemap.ts` (with per-locale alternates, driven by `INDEXABLE_ROUTES`), `robots.ts`, `manifest.ts`, `icon.svg` and `apple-icon.tsx`.
- **Indexing:** auth and admin routes are `noindex` in both locales, including production. The BFF sends private, non-cacheable responses. Non-production builds also disallow crawling and publish an empty sitemap.

To add an indexable page: create the route, call `buildMetadata({ locale, path, title, description })`, and add its path to `INDEXABLE_ROUTES` in `src/constants/routes.ts`.

## API layer and proxy

The browser calls same-origin Route Handlers under `/api/*`. The admin BFF validates requests and forwards allowed routes to `admin-be` for authentication and permission checks. The sign-in form renders with the initial server response. `src/proxy.ts` negotiates locales.

Add a domain:

```text
src/api/<domain>/{keys,requests,queries,mutations,type,index}.ts
src/app/api/<domain>/route.ts        # mirror the backend path
```

The console refreshes through the backend-issued HttpOnly cookie. The access token lives in memory and protected queries clear when identity or permissions change. The role matrix uses `GET /api/v1/admin/roles`. Assign or revoke the administrator role from a permitted account action.

Users and Administrators list creation, last update and last sign-in timestamps. Sort by any of the three. The admin filter includes both administrator roles by default. User Tracking shows successful user sign-ins over 30 or 60 minutes and new accounts over seven calendar days. Activity dates use UTC+7. User sign-in data requires the future user application's authentication integration.

Localized field validation messages live in `common.validation`. The frontend and backend use stable field codes for required values, invalid email, length and password checks.

## Environment variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_APP_ENV` | `development`, `staging` or `production`. Non-production is `noindex` |
| `NEXT_PUBLIC_APP_URL` | Public origin of this app (canonical URLs, sitemap, Open Graph) |
| `ADMIN_API_URL` | Server-only `admin-be` origin for Route Handlers (local default `http://127.0.0.1:3000`) |

Public values are parsed in `src/constants/env.ts` and baked into the build. The private origin is validated in `src/constants/server-env.ts` at runtime. If upgrading an existing deploy, move `NEXT_PUBLIC_API_URL` to `ADMIN_API_URL` in the runtime environment.

## Storybook

See [DESIGN.md](DESIGN.md) for the responsive layout, sizing tokens and verification matrix.

`pnpm storybook` serves every shadcn component plus the app's own components (form fields, layouts, common, utilities). The toolbar switches **theme** (light and dark) and **locale** (en and vi). Providers for i18n, React Query and tooltips are applied globally in `.storybook/preview.tsx`.

Add a story next to the component as `Name.stories.tsx`. Server Components (async) cannot render in Storybook; split a presentational view out of them (see `LanguageSwitcherView`).

## shadcn/ui

All components are in `src/components/ui`. Add or refresh one with:

```bash
pnpm dlx shadcn@4.23.1 add <component>
```

If the CLI writes `from "cn"` imports, change them to `@/lib/utils`. Biome rules are relaxed for that folder only (`biome.json` overrides).

## Testing

Vitest, Testing Library and jsdom. Tests live in `__tests__/` next to the code: utilities, hooks, the axios interceptors and a component.

## Docker

```bash
docker compose up --build        # app behind nginx on http://localhost:8080
```

`docker/Dockerfile` is multi-stage (deps, builder, runner), runs as a non-root user and has a `HEALTHCHECK` on `/api/health`. Pass `NEXT_PUBLIC_*` as build args (see `docker-compose.yml`).

## CI

- **GitHub Actions** (`.github/workflows/ci.yml`): lint, format, type-check, tests with coverage, build, Storybook build, Docker build.
- **GitLab CI** (`.gitlab-ci.yml`): the same quality checks plus rootless BuildKit to publish images from the default branch and release tags. The default branch updates the `latest` image tag.

## Dependency policy

Dependencies track stable releases that meet the pnpm release-age policy (`minimumReleaseAge`). Dependency install scripts require an entry under `allowBuilds` in `pnpm-workspace.yaml`. `@types/node` follows the Node major pinned in `.nvmrc`.

Update everything with `pnpm up --latest`, then run `pnpm check` and `pnpm build`.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, verification and reporting guidance. The project source is available under the [MIT License](LICENSE). The bundled Geist fonts have their own [SIL Open Font License](src/assets/fonts/LICENSE.txt); third-party dependencies retain their respective licenses.
