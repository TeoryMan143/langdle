# Conventions

Rules about *how* code is written here. The layout rules are in
[`ARCHITECTURAL_SPINE.md`](./ARCHITECTURAL_SPINE.md).

## Naming

- Files and folders: `kebab-case` (`change-request-dialog.tsx`,
  `use-lang-pages.ts`). Hooks are named `use-<thing>`.
- Components: `PascalCase`, one main component per file, `export default`.
  Small private helpers (`InputError`, `CheckButton`) stay unexported in the
  same file, below the component that uses them.
- Functions, variables: `camelCase`, named exports. Services and actions export
  named functions — no default-exported object of functions.
- Controllers `export default` their router.
- zod schemas: `<subject>Schema`; a factory that takes the translator is
  `create<Subject>Schema(t)`.
- Database tables: `<name>Table` in `core/database/relational/tables.ts`,
  snake_case column names in Postgres, camelCase in TypeScript.
- Redis keys: `<group>:<id>` through the `core/database/redis/key-getters.ts`
  helpers; the group prefix is a constant in the owning service.

## Formatting and lint

Biome decides, `biome.json` is the source of truth: 2 spaces, 80 columns, single
quotes (JSX included), semicolons, trailing commas, `asNeeded` arrow parens, LF.
Run `npx biome check --write src tests` before finishing; imports are sorted by
the assist action, so never hand-sort them. CSS is checked too: the parser has
`tailwindDirectives` on, so `globals.css` (`@plugin`, `@theme`,
`@custom-variant`) is linted and formatted like everything else.

Some layering rules are lint errors, not just prose: `biome.json` overrides
forbid `@/modules` and `@/app` imports in `core` (except the app shell in
`core/components/main`), `next/*` request APIs in controllers, services and
middlewares, and `next/link` in components. `tests/core/rules.test.ts` checks
what Biome cannot: the design tokens, `export type` outside `types.ts` and
literal strings in `toast.*`. A rule change that touches one of them updates
the check in the same change.

Keep `tsc --noEmit` and `pnpm build` clean. `any` is not used; when a Redis
payload has no knowable shape, type it `unknown` and narrow, or use the existing
`SearchDocumentValue` style.

## Results and errors

- **Actions never throw.** They return `ActionResult<T, E>` built with
  `actionSuccess` / `actionError` from `core/lib/action.ts`. Callers branch on
  `res.success` and read `res.result` or `res.error`.
- **An error is a key, not a sentence.** Actions return short camelCase keys
  (`notSignedIn`, `tokenExpired`, `nicknameAlreadyExists`) that the UI feeds to
  `t(...)`. Every new key gets an entry in all three files of `messages/`.
  Validation failures are the exception: the action forwards the flattened zod
  error object so forms can map it onto fields.
- **The API answers `{ key, message, errors? }`** on every failure, built with
  the `core/lib/http.ts` helpers (`apiError`, `notFound`, `forbidden`,
  `unknownError`). `key` is for clients, `message` is for humans debugging,
  `errors` carries `flatten()` output. Success responses return the resource
  itself (`201` when something was created). A write answers what it stored, or
  `{ <id field> }` when there is nothing more to say (`{ success: true, lang }`
  for a status change), never a bare `{ key: 'success' }`.
- **Services swallow and report.** A service that fails logs with
  `console.error` and returns `null` / `false` / `[]` so the controller can pick
  the status code; it throws only for a broken invariant (no daily language
  defined, no active languages to pick from).
- Never let a password leave a service: strip it (`toUserDTO`, the
  `userTableWithoutPassword` selection) and return `UserDTO`.

## Writing a controller

Parse with `parseJsonBody(c, schema)` and forward `parsed.response` on failure;
read the query with `c.req.query()` / `c.req.queries()`, never by building a
`URL` by hand. Put `authMiddleware` (then `adminMiddleware`) in the route
definition rather than checking the user inside the handler. Register static
paths before dynamic ones (`/random` before `/:id`). Authorization that needs
domain knowledge is a service function (`canEditLanguage`), not an inline query.

## Writing an action

One action, one endpoint, through `apiRequest` — never a bare `fetch` and never
a hand-built `${baseUrl}/api/...` string:

```ts
export async function setLangStatus(langId: string, status: boolean) {
  const res = await apiRequest<{ lang: string }>(`/lang/${langId}/status`, {
    method: 'put',
    auth: true,
    searchParams: { active: status },
  });

  if (!res.success) {
    return actionError(res.error.key);
  }

  revalidatePath(`/data/${langId}`);

  return actionSuccess(res.result.lang);
}
```

`auth: true` attaches the session cookie; the helper already returns
`notSignedIn` when there is none, so do not read cookies again. `auth:
'optional'` attaches it when there is one and calls anonymously otherwise.
`forwardClient: true` hands the browser's IP and headers to the API (see the
spine's *Game logs*); it reads the request headers, so use it only in actions
the browser calls, never in a render that should stay static.

The session cookie has exactly one definition: `core/lib/session-config.ts`
(name, lifetime, `sessionCookieOptions`). Every writer goes through it — the
`next/headers` helpers in `core/lib/session.ts`, the hono Google callback and
the sliding refresh in `src/proxy.ts`. Never spell the cookie name or its
attributes out by hand; a second copy is what silently broke the refresh once
already.

## Components

- Server components by default. `'use client'` only for interactivity, and as
  the first line of the file.
- Pages stay thin: resolve params, call actions, render module components,
  redirect on failure. No data shaping or `fetch` in a page.
- Client data goes through TanStack Query, and for languages specifically
  through the hooks of `lang-data` instead of calling the actions directly. A
  list of the whole catalogue never loads it at once: it reads it
  batch by batch with `useLangPages` (`GET /lang/page`), with the first batch
  read by the server component and handed over as `initialPage`, and the
  `LoadMore` component at its end. A picker (the game, the profile's language
  selector) searches with `useLangSearch` instead: it loads the light
  `/lang/names` list once per locale and ranks it on every keystroke, with no
  debounce and no request.
- Shared UI comes from `core/components/ui`, which is shadcn-style: `cva`
  variants, `cn()` for class merging, `React.ComponentProps<'x'>` for props.
  Icons are small components in `core/components/icons`.
- Everything visual follows the neobrutalism design and the Base UI usage rules
  in [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md): kit first, missing components
  from the neobrutalism.dev registry, theme tokens instead of raw values.

## Forms

react-hook-form with `zodResolver`, the schema from the module's `schemas/`, and
this flow on submit: `toast.loading` with an id, call the action, on a string
error `toast.error(t('errors.' + res.error), { id })`, on an object error map
`fieldErrors` with `setError` and show the generic validation toast, on success
`toast.success` and navigate with the localized `useRouter` from
`@/i18n/navigation`.

## i18n

- All user-facing text comes from `messages/<locale>.json`; `en`, `es` and `pt`
  stay in sync, keys grouped per page or feature (`AuthPage`, `AccountPage`,
  `Features`, `Exonyms`).
- Every new key must also be declared in `src/i18n/messages-schema.json`: add
  it to the `properties` of its group and to that group's `required` list, next
  to its neighbours in the message files. A key present in `messages/` but
  missing from the schema is incomplete.
- Components navigate with `Link` / `useRouter` / `usePathname` from
  `@/i18n/navigation`, not from `next/*`. URLs carry no locale today
  (`localePrefix: 'never'`), but those helpers are what keeps the locale if
  that ever changes. Server pages may call `redirect`, `notFound` and
  `RedirectType` from `next/navigation`; `useSearchParams` and `useParams`
  come from `next/navigation` everywhere (next-intl has no equivalent).
- `useTranslations` in client components, `await getTranslations` in server
  components and actions. Translations never reach a controller or a service:
  the API is locale-agnostic and answers with keys.
- **The messages are shared with the mobile app.** `mobile/` bundles a copy of
  `messages/*.json` and reads the same keys. So:
  - Renaming, moving or deleting a key is a change to both clients: search
    `mobile/lib` for the key and update it in the same change.
  - Strings that exist only in the app go in the `Mobile` group (all three
    files plus the schema, like any other key). Strings the web shows too keep
    the web's key, so both clients say the same thing.
  - After any change to `messages/` (or to `public/flags/`), run
    `dart run tool/sync_shared.dart` from `mobile/` and commit the copies in
    `mobile/assets/` with the change.
  - Placeholders stay simple `{name}` interpolations. The app's translator
    does not implement ICU plurals or selects, so a message that needs them
    must be split into separate keys.

## Tests

Vitest, imports through the `@/` alias, two projects (`vitest.config.mts`):

- **`unit`** — `tests/<module>/<subject>.test.ts(x)`. Pure logic (`getMatching`,
  `applyFeatureStatus`, email templates). No database, no Docker. Importing a
  service pulls in the database clients, so anything a test needs from the
  environment is defaulted in `vitest.setup.ts`.
- **`api`** — `tests/<module>/<subject>.api.test.ts`. They call the real REST
  API (`api('PUT', '/lang/x', { token, body })` from `tests/support/api.ts`,
  which goes through the same `route.ts` handlers Next mounts), so controllers,
  middlewares, services, drizzle and Redis are all exercised.

### The isolated databases

The `api` project never touches a real database. Before the run,
`tests/support/global-setup.ts` starts two containers with Testcontainers —
`postgres` and `redis/redis-stack-server` (RedisJSON + RediSearch) — and applies
the real `drizzle/` migrations to the empty Postgres, so a migration that does
not build the schema of `tables.ts` fails the suite. Before every test
`tests/support/setup.ts` truncates every table and flushes Redis, so tests are
independent and may run in any order. Files run one after the other because
they share the containers.

`tests/support/setup.ts` replaces every external dependency, whatever `.env`
says: the databases point at the containers (and it refuses to run against a
non-local host), the secrets are made up and `sendEmail` is a mock. The
production client is `neon-http`, which cannot talk to plain Postgres, so
`tests/support/neon-shim.ts` answers the driver's own HTTP calls with a real
query against the container; that keeps the real driver (and `NeonDbError`) in
the loop.

Writing one: arrange with the factories in `tests/support/factories.ts`
(`createTestUser` / `createTestAdmin` give a user and a live session token,
`seedLanguage` stores a language in Redis), act through `api(...)`, assert on
the response and, when the point is persistence, on the database through `db`.
Expected `console.error` / `console.log` output is muted; run with `TEST_LOGS=1`
to see it. A known bug is pinned with `test.fails` and a `KNOWN BUG` comment
saying how to fix it, so the test turns red the day it is fixed.

### The browser tests

What only shows in a browser (hooks, clicks, `localStorage`, what the page
logs) is tested with Playwright: `tests/<module>/<subject>.e2e.ts`, run by
`pnpm test:e2e`, apart from `pnpm test`. `tests/support/e2e-setup.ts` starts a
Redis container with a few languages (Italian is today's) and `next dev` on
port 3100, with every variable of `src/core/env.ts` replaced: a variable added
there is added to its `appEnv` too, or Next reads the real one from `.env`.
There is no Postgres behind it, so these tests play signed out.

- Find things the way a player does: by role, label or text.
- Each test gets a new browser with empty storage. They share the Redis, so
  look for your own entries (the `visitor-id` of the page), never for all.
- Next allows one dev server per folder: stop `pnpm dev` first.

The RediSearch index (`idx:langs`) is defined in `tests/support/redis.ts` and
must be kept in line with the one in the real Redis.

## Commits

Conventional commits, imperative and lowercase: `feat: add change request
feature for language attributes`, `fix: …`, `refactor: …`, `chore: …`.
