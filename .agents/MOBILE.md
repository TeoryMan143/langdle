# Mobile app

`mobile/` is the Flutter client for iOS and Android. It is a **second client of
the same REST API**, not a second product: same endpoints, same translations,
same flags, same neobrutalism look. Read
[`ARCHITECTURAL_SPINE.md`](./ARCHITECTURAL_SPINE.md) for the API it talks to;
this document covers the app itself and what the web side must keep in mind
for it.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Flutter 3.47 (Dart 3.13), Material 3 as the base, restyled. CI pins the exact version (`flutter-version` in `.github/workflows/tests.yaml`): from 3.48 `package:flutter/material.dart` is deprecated for `material_ui`, so upgrading means migrating those imports too |
| State | `provider` + `ChangeNotifier` |
| Navigation | `go_router` (`StatefulShellRoute` for the tab bar) |
| HTTP | `http`, wrapped by `core/api/api_client.dart` |
| Local storage | `shared_preferences` (per-device conveniences only), `flutter_secure_storage` (the session) |
| Sign in | `google_sign_in` and `sign_in_with_apple`: they only produce the ID token the API verifies |
| Icons | Material icons, `flutter_svg` for the few web SVGs (the Google logo) |
| Fonts | `google_fonts`: Dongle (display), Noto Sans (body), Roboto Mono (eyebrows) |
| i18n | the web's `messages/*.json`, bundled as assets, read by `LocaleController`; `flutter_localizations` for Material's own strings |
| Lint | `flutter_lints` (`analysis_options.yaml`), `dart format` |

Bundle ids: iOS `teo.taberna.langdleApp`, Android `teo.taberna.langdle_app`.
They are also referenced by the deep link files in `public/.well-known/` and by
the OAuth client ids (`GOOGLE_MOBILE_CLIENT_IDS`, `APPLE_CLIENT_IDS`); change
them together.

## Layout

```
mobile/
  lib/
    main.dart        app root: loads the locale, provides the repositories
    router.dart      routes, one shell branch per tab
    core/            same role as src/core: shared by every module
      config.dart    API_BASE_URL
      api/           ApiClient + ApiException: the only HTTP code
      i18n/          LocaleController, context.t()
      theme/         tokens.dart (the design tokens), app_theme.dart (light
                     and dark), theme_controller.dart (the chosen theme)
      ui/            the kit: NeoButton, NeoCard, NeoPill, Eyebrow, showNeoDialog,
                     showNeoConfirm, LangFlag, FeatureResult, FeatureStatusChip,
                     NeoLoading, NeoError
      shell/         header, theme switch, locale picker, bottom tab bar
      models/        types shared across modules (LanguageName, Language,
                     Country)
      search/        the language search ranking, ported from the web, and
                     its generated accent table (search_fold.g.dart)
    modules/<name>/  one feature, named after the web module in snake_case
                     (auth, user_profile, lang_guess, lang_data,
                     lang_permissions, lang_atlas, meta, how_to_play,
                     game_logs; lang_requests has no screens yet)
  assets/i18n, assets/flags   generated: copied from the web, never edited here
  tool/sync_shared.dart       the script that copies them
  tool/build_search_fold.mjs  generates core/search/search_fold.g.dart (Node)
  test/                       flutter test
```

### Inside a module

| File | Role | Web equivalent |
| --- | --- | --- |
| `<name>_repository.dart` | calls the endpoints through `ApiClient`, parses JSON into models | `actions.ts` |
| `<subject>_controller.dart` | a `ChangeNotifier` holding a screen's state and its operations | the module's `hooks/` |
| `<subject>_models.dart` | plain immutable classes with `fromJson` / `toJson` | `types.ts` |
| `screens/` | one widget per route | `src/app/[locale]/…/page.tsx` |
| `widgets/` | widgets owned by the module | `components/` |

A widget used by more than one module moves to `core/ui/`, a model to
`core/models/`, exactly like the web's `core` rule.

## Rules

1. **The API is the only data source.** Every request goes through
   `ApiClient`, from a repository. Widgets and controllers never build URLs or
   call `http` directly. The app does not reimplement what the API decides:
   guess matching, permissions and validation stay on the server. Client-side
   logic is limited to presentation (the pickers' search ranking, a port of
   the web's `core/lib/search.ts`, see *Language lists and search*).
2. **No hardcoded user-facing text.** Every string comes from the messages:
   `context.t('Group.key')` inside `build`,
   `context.read<LocaleController>().t(...)` in callbacks and async code
   (`context.t` watches the locale and must not run outside `build`).
   Placeholders use the web's `{name}` syntax:
   `t('Game.youGuessed', {'lang': name})`.
3. **Reuse the web keys.** A screen that shows what a web page shows uses that
   page's keys (`Game.*`, `HowToPlayPage.*`, `PublicDataPage.*`,
   `Features.name.*`, `Exonyms.*`). Only strings that exist on mobile alone
   (tab labels, retry, connection errors) go in the `Mobile` group. See the
   i18n rules in [`CONVENTIONS.md`](./CONVENTIONS.md) for how to add one.
4. **Errors are keys.** `ApiException.key` is the API's `key`; show it through
   `t(...)` like the web does. `key == 'network'` (unreachable server, timeout)
   is shown as `Mobile.connectionError`. Use `NeoError` with a retry for a
   screen that failed to load, and a `SnackBar` for a failed action.
5. **Follow the design system.** The rules in
   [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) apply as they are: use the kit in
   `core/ui` before writing a widget, and build new ones only from
   `NeoColors`, `context.neo` (the `NeoPalette` of the current theme), `Neo`
   (2px border, 5px radius, hard 4px shadow) and `NeoText`. A colour that
   differs between light and dark comes from `context.neo`, never from a
   constant, or the dark theme breaks; secondary text is
   `context.neo.faded(…)`, not a translucent black.
   No Material elevation, blurred shadows, ripples or default Material look on
   pressable elements. The press-into-the-shadow animation of `NeoButton`
   replaces the web hover. The game's green / amber / red stay the one colour
   exception.
6. **`google_fonts` gives families, not themes.** Its `*TextTheme` helpers are
   built on the `material_ui` package and do not type-check against
   `flutter/material.dart`. Use `GoogleFonts.x().fontFamily` or the
   `GoogleFonts.x(...)` `TextStyle`s (`NeoText` wraps them).
7. **Routes mirror the web paths** (`/`, `/random`, `/data/public`,
   `/howtoplay`, …), so a web link and a deep link can map to the same screen.
   A new tab is a new `StatefulShellBranch`. A pushed screen is a `GoRoute`
   nested under its tab.
8. **State lives in controllers.** Repositories are provided once in
   `main.dart`. A screen's `ChangeNotifier` is created by its route in
   `router.dart` and reached with `context.watch` / `context.read`. A
   controller that notifies after async work guards against being disposed
   (see `GameController._notify`).
9. **Storage is per device.** `shared_preferences` is for things like the
   chosen locale, the chosen theme (`theme`: `dark` / `light`, none follows
   the system, like the web's `localStorage`) and the saved daily game
   (`day-save`). Session tokens and
   anything secret go in the platform keychain (`flutter_secure_storage`),
   never in `shared_preferences`.
10. **Game rules match the web.** Same attempt limit (`GameController.maxAttempts`
    and `MAX_ATTEMPTS` in `use-day-save.ts`), the daily language rolls at 00:00
    UTC, the matching order is correct, partial, then incorrect. The `hints`
    the API answers are hidden until traded for: the location hint (distance,
    direction) and the family hint (relation) cost one attempt each, need a
    guess, never take the last attempt, and show from the latest guess on
    (`visibleHints` in both clients). Traded hints count as attempts, in the
    history too. Change both clients together.

## Auth

The `auth` module mirrors the web's: `/signin`, `/signup`, `/endgoogle`
(finishing a Google **or** Apple sign up) and `/account`, all in the account
tab.

- **`AuthController`** is app-wide (created in `main.dart`, like
  `LocaleController`) and is the only owner of the session. It implements
  `ApiSession`, so `ApiClient` signs every request with
  `Authorization: Bearer`, saves the renewed expiry of each
  `X-Session-Expires-At` answer, and closes the session when a request that
  carried it gets `notSignedIn`. Other modules never touch the token: they call
  their endpoints and the client signs them.
- **The session lives in the keychain** (`SessionStore`, rule 9). At launch
  `restore()` opens it if it has not expired and refreshes the user from
  `GET /auth/me` in the background, so an offline launch stays signed in.
- **The router guards the tab** through `signedInChanges`: `/account` without a
  session goes to `/signin`, the sign in screens with one go to `/account`.
  Screens do not navigate after signing in or out; the guard does.
- **Google and Apple only prove identity.** `NativeOAuth` gets an ID token from
  the platform SDK; `POST /auth/{google,apple}/token` verifies it and answers a
  session or a `needsSignup` data token, which `/endgoogle` finishes with
  `POST /auth/oauth/signup`. Cancelling the provider sheet is not an error.
- **Validation is the API's.** The forms send what was typed and show the
  `invalidData` field messages (`ApiException.fieldErrors`) under each field.
- **The account screen composes three modules**, like the web page: the auth
  data, `user_profile`'s `ProfileLanguages` (native and fluent languages; each
  edit hands the user the API answered to `AuthController.updateUser`) and
  `lang_guess`'s `GameHistory`. Their controllers are created by the
  `/account` route.
- **Finished games go to the history** (`PUT /guess/history`) when signed in,
  from `GameController`, with the web's counts: the misses plus the right
  guess. `GuessRepository.historyChanges` reloads an open history.
- **Streaks** (`StreakController`, app-wide like the web's `useStreaks`): signed
  in from `GET /guess/streaks`, reloaded on `historyChanges` and on sign in or
  out; signed out from the finished daily games kept on the device
  (`daily-results` in `shared_preferences`, `yyyy-mm-dd` → won, the web's
  `localStorage` key). `dayStreak` is a port of the web's, with the same cases
  in `test/streak_test.dart` as in `tests/core/streak.test.ts`. They show under
  the daily timer, in the daily result dialog and on the account.
- **The sign up hint** (`SignUpHint`, the web's): a tooltip over the account
  tab, opened by `showSignUpHint` when a signed out player closes the result
  dialog. Once per device (`signup-hint-seen` in `shared_preferences`).
- **Permission links** (`/addpermission?token=`, also with a locale prefix)
  open `AddPermissionScreen` in the account tab, which claims the token. The
  guard is `routeRedirect` in `router.dart`: signed out, the link goes to
  `/signup?redtk=<token>`; the token rides along through `/signin` and
  `/endgoogle` (`withRedirectToken`) and the guard returns to the link once the
  session opens, like the web's `?next=` return path.

### Provider setup

Google needs OAuth clients in the Google Cloud project of `GOOGLE_CLIENT_ID`:
an **Android** client (package `teo.taberna.langdle_app` + the SHA-1 of each
signing key, debug included) and an **iOS** client (bundle
`teo.taberna.langdleApp`). On Android the ID token is addressed to the web
client (`GOOGLE_CLIENT_ID`); on iOS it can be addressed to the iOS client, so
list both mobile client ids in the API's `GOOGLE_MOBILE_CLIENT_IDS`. Then build
with:

```bash
flutter run   --dart-define=GOOGLE_SERVER_CLIENT_ID=<web client id>   --dart-define=GOOGLE_IOS_CLIENT_ID=<iOS client id>
```

and set `GOOGLE_REVERSED_CLIENT_ID` (the iOS client id reversed,
`com.googleusercontent.apps.<id>`) in `ios/Flutter/Debug.xcconfig` and
`Release.xcconfig`: it is the URL scheme Google returns through. Without
`GOOGLE_SERVER_CLIENT_ID` (or, on iOS, `GOOGLE_IOS_CLIENT_ID`) the Google
button is hidden.

Apple is offered on iOS only: on Android it needs a web callback the API does
not have. The App ID needs the *Sign in with Apple* capability (the
`Runner.entitlements` file already requests it, which needs a paid developer
team to sign), and the API's `APPLE_CLIENT_IDS` must contain the bundle id.

### Release signing

Android release builds are signed with the key described in
`android/key.properties`, which git ignores along with every `.jks`:

```properties
# storeFile is relative to android/, whose .gitignore covers *.jks
storeFile=langdle-release.jks
storePassword=…
keyPassword=…
keyAlias=langdle
```

Without that file they fall back to the debug key. The release key's SHA-1
needs its own Android OAuth client, and its SHA-256 goes in
`public/.well-known/assetlinks.json`. Losing the keystore or its passwords
means no more updates to an app already signed with it: keep a backup outside
the repo.

### Releasing

`/release [patch|minor|major|X.Y.Z] mobile` (the project skill in
`.claude/skills/release/`) gives the pubspec the same version name as
`package.json`, raises its build number by one, builds the APK and AAB with
`env.prod.json`, tags `vX.Y.Z` on `dev`, and attaches the APK as
`langdle.apk` to a GitHub release marked *latest*. The web's
`NEXT_PUBLIC_ANDROID_APP_URL` points at `releases/latest/download/langdle.apk`,
so web-only releases are published with `--latest=false` so the link keeps
resolving.

### App links

The web host whose links open the app is a build setting, `localhost` until
set: the `langdle.appLinkHost` Gradle property on Android
(`android/gradle.properties` or `-Plangdle.appLinkHost=`) and `APP_LINK_HOST`
in `ios/Flutter/Debug.xcconfig` and `Release.xcconfig` (an Associated Domains
entitlement, also a paid team capability). That host must serve
`public/.well-known/` with the real Team ID and release SHA-256 in place of
their placeholders, or the OS will not verify the links.

## Game logs

`GameController` reports its events through `GameLogRepository`
(`POST /logs/game`, the web's `game-logs` module): `start` when a game loads
that is not over (a resumed daily one with `resumed` and its attempts), every
`guess`, every `hint` traded for and the `win` or `lose`. The `gameId` lives in the daily save, so a
resumed game keeps it. The repository adds the device details (platform,
locale, time zone, screen) and a `visitor-id` kept in `shared_preferences`;
the API reads the IP and the user agent from the request. It never throws: a
log that fails is dropped. Change the events together with the web's
`use-game.tsx`.

## Language lists and search

The app never loads the whole catalogue with its features. Like the web:

- **The atlas pages it.** `AtlasController` reads `GET /lang/page?sort=active`
  (playable languages first, as on the web) in batches
  of `LangRepository.pageSize` (24), the next one as the end of the list comes
  within reach (`ScrollNotification` or, for a batch too short to fill the
  screen, `ScrollMetricsNotification`), and its counters from
  `GET /lang/summary`. A search asks the API (`?q=`) once the typing pauses
  for `AtlasController.searchDebounce` (300 ms); answers for an older query
  are dropped.
- **The pickers search names.** The game's pool and the profile's language
  picker read `GET /lang/names` once (`LangRepository.names`, cached for the
  life of the app) and rank it on every keystroke with `LanguageSearch`,
  which adds the exonym translated in the current locale (the web action does
  the same). The game offers the playable languages, the profile every one.
- **One ranking.** `core/search/search.dart` is a port of the web's
  `src/core/lib/search.ts` and the API's `?q=` ranking: same accent folding,
  ranks and typo distance, and the same cases in `test/search_test.dart` as
  in the web's `tests/core/search.test.ts`. Change them together.
- **Accents without NFD.** Dart has no Unicode normalization, so
  `normalizeSearchText` folds precomposed characters through
  `search_fold.g.dart`, a table generated from JavaScript's own
  `normalize('NFD')` (`node tool/build_search_fold.mjs`), then strips `\p{M}`
  as the web does.
- A guess keeps the `LanguageName` it was made with; saves that still carry a
  whole language read the same.

## Shared assets

`messages/*.json` and `public/flags/*.webp` are copied into
`mobile/assets/` by:

```bash
cd mobile && dart run tool/sync_shared.dart
```

Run it after any change to the messages or the flags, and commit the copies
with the change. The app ships what is in `assets/`, not what is in the web
folders.

Languages added through language requests have their flag only in the R2
bucket. `LangFlag` tries the asset, then `$FLAGS_BASE_URL/flags/<code>.webp`,
then the unknown flag, like the web `LangImage`. Build with
`--dart-define=FLAGS_BASE_URL=<the web's NEXT_PUBLIC_FLAGS_URL>`.

**Pending:** the app has no language request form or review yet. The endpoints
are ready (`/api/lang/language-requests`, multipart `data` + `flag`; see the
spine's inventory).

## Code style

- Files and folders in `snake_case`, classes in `PascalCase`, members in
  `camelCase`. Private widgets of a single file stay private (`_GuessRow`)
  below the public one.
- `dart format lib test tool` and `flutter analyze` must be clean, infos
  included.
- Follow the web's comment style: a short doc comment on public classes and
  on anything non-obvious, nothing restating the code.

## Running and configuration

```bash
cd mobile
flutter pub get
flutter run                                          # against pnpm dev
flutter run --dart-define-from-file=env.json         # every define at once
flutter run --dart-define=API_BASE_URL=https://…     # against another API
            --dart-define=FLAGS_BASE_URL=https://…   # the flags bucket
                                                     # + Google ids, see Auth
flutter analyze && flutter test
```

`env.json` (git ignored, copied from `env.example.json`) holds the four
defines: `API_BASE_URL`, `FLAGS_BASE_URL`, `GOOGLE_SERVER_CLIENT_ID` and
`GOOGLE_IOS_CLIENT_ID`. A new define goes in both files.

Without `API_BASE_URL` the app calls `http://localhost:3000`. On Android, a
phone or an emulator reaches the dev server through USB forwarding. Run this
once per connection (`adb` is in `%LOCALAPPDATA%\Android\Sdk\platform-tools`):

```bash
adb reverse tcp:3000 tcp:3000
```

Plain `http` is allowed only for local development: Android through
`usesCleartextTraffic` in the **debug** manifest, iOS through
`NSAllowsLocalNetworking`. Release builds talk to an `https` API.

## Tests

`flutter test` runs `mobile/test/`: pure logic such as models, JSON parsing,
the search ranking and the daily save, with no network. The API behaviour is
already covered by the web's `pnpm test:api`. The app's tests only check that
it reads the API's answers correctly, and that the client keeps the session
(`test/auth_test.dart` drives `AuthController` through a mocked `http`
client). When an endpoint's response shape
changes, update the model's `fromJson` and its test in the same change.
