# Injust Release

Local macOS app (Electron) where Louis (the artist Injust) plans albums, EPs and singles from the first idea to the release, and links his local files without moving them. UI in English and French; code, docs and commits in English.

Architecture and conventions mirror `~/Sites/mossyleaf-studio/mossydew` (read its `CLAUDE.md` when in doubt), ported to Electron and TypeScript.

Business rules live in [`docs/business/`](docs/business/README.md): read the relevant page before touching a domain concept, and update it in the same commit when a rule changes.

## Commands

`npm run dev` · `npm test` · `npm run test:unit` · `npm run test:integration` · `npm run typecheck` · `npm run lint` · `npm run depcruise` · `npm run e2e` · `npm run build` · `npm run dist` · `npm run icons` · `npm run qa` (must pass before every commit).

No Docker: tests run on the host, on Electron's own Node (`ELECTRON_RUN_AS_NODE`), so integration tests hit the exact SQLite (`node:sqlite`) that production uses.

- **Linux**: `npm ci`, then `xvfb-run -a npm run qa` runs the whole gate (`xvfb-run` hides the e2e window there; without a `DISPLAY`, `npm run e2e` starts it itself). The pull request's `gate` runs on Linux too. Nothing checks macOS on its own: only `npm run qa` on the Mac proves the accessory start, the tests Linux skips and the app as it ships, so run it there before `npm run dist`, and before merging a change to files, folders, windows or menus.
  - A test skips itself only when a condition it needs is missing, found by trying it (`tests/support/FileSystemConditions.ts`): file names that match whatever their case, or whatever their Unicode form (NFC or NFD), and folder permissions that apply to the user running the tests (not to root). `FileSystemConditions.test.ts` fails on macOS when one is missing, so no such test is ever skipped there. A test about something only macOS has skips on the platform.
  - `npm test -- --reporter=verbose` shows why a test was skipped; for e2e, the HTML report (`tests/e2e/report`).
  - As root on Linux, the e2e app starts without `app.enableSandbox()` (Chromium refuses it); every other start is sandboxed.
- Unit and integration tests use temp dirs only (`tests/support/TempDir`, `TestKernel` with `FrozenClock` and `FakeNative`). Never point a test at `~/Music` or `~/Nextcloud`.
- e2e (`tests/e2e`, Playwright `_electron`) launches the built app with a temp `HOME` and userData. The env overrides below are honoured **only when unpackaged**:
  - `INJUST_E2E=1` (window invisible: transparent, click-through, hidden from Mission Control, not throttled, so Playwright and screenshots work without ever showing a window on Louis's screen; accessory activation policy on macOS, saved bounds ignored, restore exits instead of relaunching);
  - `INJUST_E2E_VISIBLE=1` shows the e2e window (inactive) for local debugging only. Agents and scripts never set it, and never launch the app any other way (`npm run dev`, `npm start`, plain `electron .`): every launch goes through Playwright `_electron` with `INJUST_E2E=1`;
  - `INJUST_USER_DATA_DIR`, `INJUST_NOW` (an `OffsetClock`), `INJUST_SYSTEM_LANGUAGES` (comma-separated, replaces `app.getPreferredSystemLanguages()`, which ignores `LANG` on macOS);
  - `ELECTRON_RENDERER_URL` (set by `electron-vite dev`);
  - `INJUST_INSTAGRAM_URL` replaces Instagram's address; e2e always sets it (a fake platform or a dead address);
  - `INJUST_GOOGLE_URL` replaces Google's token, YouTube and Analytics addresses; e2e always sets it (a fake platform or a dead address), the consent page is then `https://google.invalid`, and the e2e helper stubs `shell.openExternal`;
  - `INJUST_TIKTOK_URL` replaces TikTok's API address; e2e always sets it (a fake platform or a dead address), the consent page is then `https://tiktok.invalid`;
  - `INJUST_SP_BRIDGE_DIR` replaces the folder of the Super Productivity plugin's journal (`~/Library/Application Support/injust-releases-sp`); the e2e helper always points it into the sandbox.
- Playwright emulates `prefers-color-scheme: light` unless launched with `colorScheme: null`; the fixture does that so the appearance follows `nativeTheme`.
- A fresh database opens the Welcome page (A4). The e2e helper `mainWindow(app)` completes onboarding through `complete-onboarding` and reloads on What's next; pass `{ onboard: false }` to test the first run.

## Architecture

- Processes: main (database, files, native APIs), sandboxed preload (`window.injust`: invoke, on, pathForFile), Vue renderer (hash router; `vue/{domain,infrastructure,application,presentation}` + `i18n`, import directions checked by ESLint), served from `app://renderer/` in production.
- Main has one folder per bounded context, `src/main/<Context>/{Domain,Application,Infrastructure,Presentation}`, each an onion (Domain → Application → Infrastructure / Presentation), plus the composition root `src/main/{index,Kernel,ErrorReporting,StartupFailures}.ts` and `src/main/Wiring/` (`Adapters.ts` builds what several contexts share, `<Context>.ts` the handlers and channels of its context; only `Kernel.ts` imports it). `npm run depcruise` enforces the layers and the links between contexts.
- One use case = one command + one handler (`<Context>/Application/<UseCase>/`) = one IPC channel factory (`<Context>/Presentation/Ipc/<UseCase>Channel.ts`, kebab-case name, valibot schema inside). `Wiring/<Context>.ts` lists the channels of its context explicitly. Known exceptions: the native action channels with no data (`choose-paths`, `open-external`, `open-data-folder`, `open-licences`, `show-context-menu`, `set-page-context`) call a `Shared/Presentation/Native` port directly, with no Application handler; `open-linked-file`, `reveal-linked-file` and `quick-look-linked-file` share the `ResolveLinkedFileHandler` query and differ only in the Shell call; `OpenLinkedMediaHandler` serves the `injust-media://` protocol, not a channel.
- A new use case goes in the context that owns the data it changes or what it computes (the publishing plan, stats, the release sheet), the latest one when there are several; a page that only reads and assembles several contexts goes in Overview.
- Channel kinds: query (followable), scan (disk walks, never followed), command (serialized by the `CommandQueue`), action (native, no data change).
- The Domain and Application of a context use another context only as the `LINKS` table of `.dependency-cruiser.cjs` allows (Shared is open to all), and `npm run depcruise` enforces it. Never add to the table only to make an import pass. What each context owns, and their order: [« Contexts »](docs/guides/architecture.md#contexts).
- `electron` is imported at runtime only in `Shared/Presentation/Native/Electron*.ts`, `Shared/Presentation/Window/` and `Shared/Presentation/Protocol/`. `Kernel.ts` and `Wiring/` never import it; `TestKernel` boots it with `FakeNative`.

## Guides

Read the guide before touching its area (plain links, not imports: open one only when the task needs it), and update it in the same commit when what it describes changes.

| You touch | Read first |
|---|---|
| the main process: contexts, contract, errors, snapshots, file probes, publishing plan, footage | [`docs/guides/architecture.md`](docs/guides/architecture.md) |
| the renderer: overlays, pages, player, menus, tabs, appearance | [`docs/guides/renderer.md`](docs/guides/renderer.md) |
| the Super Productivity plugin, task sharing, network code | [`docs/guides/super-productivity.md`](docs/guides/super-productivity.md) |

## Rules

- No comments in code, templates, CSS or SQL (ESLint `local/no-comments`, `conventions.test.ts`).
- Entities: private state, named constructors, `restore`/`toState`, intention-named mutators, no setters. `now`/`today` are passed in.
- Value objects validate in their named constructors. Enums are `as const` objects; there is no TS `enum`.
- Strict TypeScript; no `any`, no non-null assertions; `import type` for types.
- Never write, move, rename or delete user files. Write APIs only in `<Context>/Infrastructure/{Persistence,Backup,System}`. No `child_process`, no `shell.trashItem`. ESLint enforces it elsewhere in `src/main`: static `fs` imports limited to read APIs, no `node:sqlite`, `node:module` or `node:worker_threads`, no dynamic `import()` of those, no `require`, no `getBuiltinModule`/`dlopen`/`process.binding` (`tests/unit/Conventions/ReadOnlyLint.test.ts` keeps the guard honest).
- **No channel accepts a path the app writes to.** Write destinations come only from dialogs that main opens itself (`choose-backup-folder`, `export-data`, `restore-from-export`, `save-sp-plugin`, `save-release-sheet`). Paths from the window are only read, after `fs.promises.realpath` + NFC. The page cannot save files itself: `will-download` is cancelled in `index.ts` and the File System Access pickers are off (`disableBlinkFeatures: 'FileSystemAccessLocal'` in `MainWindow`).
- Open only allowlisted file types (`FileType.openable`); everything else is Reveal only. `open-linked-file` re-reads the file at that moment (realpath, stat, type) and opens the real path, never trusting the stored link alone.
- The media protocol serves only linked files by id. Never add a path-based file read to the renderer bridge. No `v-html`.
- Env overrides (`ELECTRON_RENDERER_URL`, `INJUST_*`) are honoured only when `!app.isPackaged`.
- No hardcoded UI strings (vue-i18n, EN and FR, same keys, checked by `i18n/parity.test.ts`); French uses *tu*, `’`, `« »` and a no-break space before `: ; ? !`. Reka UI for every widget (no native select, checkbox or date input); Lucide icons sized in rem through CSS; BEM `<style scoped>`; rem only; colours only from `tokens.css` (hex allowed in SVG drawings); exactly one bold motion moment (ink-in) honouring `prefers-reduced-motion`; self-hosted fonts (Jost, Literata); no AI-generated images; every third-party asset in `docs/assets.md` **and** on `/credits` (`src/renderer/vue/domain/credits/credits.ts`, whose test fails when a package the app imports has no credit).
- Tests: a unit test per rule, an integration test per handler against a real SQLite file, e2e for journeys.
- Agents never open, quit or change Super Productivity or its data, and never install the plugin.
- The app's only network code is `Tasks/Infrastructure/Http/MossyDewRequest.ts`, `Stats/Infrastructure/Http/InstagramRequest.ts` (only while Instagram is connected, `GET` only), `Stats/Infrastructure/Http/GoogleRequest.ts` (only while YouTube is connecting or connected, `GET` but for the token `POST`), `Stats/Infrastructure/Http/TiktokRequest.ts` (only while TikTok is connecting or connected; the token and video list `POST`, both read only), the sign-in server `Stats/Infrastructure/Http/LoopbackSignInServer.ts` (`127.0.0.1`, only during a sign-in) and the Sentry SDK in `src/main/ErrorReporting.ts`; the plugin has none.
- An Undo is one command, never a chain of commands.
- Commits: one per feature, conventional messages.

## Data

userData `~/Library/Application Support/Injust Release/` (dev: `Injust Release (dev)`). The live database `injust-releases.sqlite` never moves and never goes in a synced folder. Backups (opt-in) are JSON in the chosen folder, written 10 min after the last change (checked every minute on the `CommandQueue`) and once, synchronously, in `before-quit`; exports go to the path of main's save dialog (`Data/Infrastructure/Backup`). With task sharing on, Injust also writes `super-productivity/tasks.json` in userData (`NodeTaskFeedStore`, the only write path added to `Tasks/Infrastructure/System`) and reads the plugin's journal, or, with the MossyDew target, syncs its tasks with MossyDew's API over HTTPS; the `task_sharing` row (with MossyDew's address and its token sealed by `safeStorage` through the `SecretBox` native port) is never exported and survives a restore, as does the `stats_connections` row (Instagram's sealed token, YouTube's and TikTok's sealed client and renewal token). Migrations are numbered SQL in `src/main/Shared/Infrastructure/Persistence/Sqlite/migrations/` forward-only, and **shipped**: Louis enters real data since 2026-10-08, so a committed migration is never edited, renumbered or deleted, and its hash in `tests/integration/Shared/Infrastructure/ShippedMigrations.test.ts` is never changed. Change the schema with a new numbered migration (rebuild a table when a constraint changes) and add its hash to that test in the same commit. Code names a schema version through `SchemaVersions.ts` (e.g. `PUBLISHING_SCHEMA_VERSION`, read from the migration's file name), never a literal; the tables of an export follow its own version (`ExportTables.at()`, B7). Before a migration lands, export a populated database of the version it migrates from into `tests/support/exports/v<N>.json` (`SqliteDataDump` through `TestKernel`, never Louis's data): `Migrations.test.ts` migrates each fixture forward and checks that every row is kept, and `ExportFixtures` loads them into a test database. Migrations are run with foreign keys off and checked with `foreign_key_check`; a database from a newer app is refused first, and a snapshot is taken before migrating an existing database. A restore from an export is applied at the next start (`SqliteRestorer`, before the database opens; the outcome is `SessionView.bootNotice`).

## Design amendments

The UI design changed nine points of the original architecture spec, and the code follows the design:
- **S1** appearance (Match macOS, Light, Dark) replaces theme presets (`choose-appearance`, `preferences.appearance`);
- **S2** minimum window 720 × 560, with a rail below 64rem;
- **S3** weeks end on Friday (`Day.fridayOnOrAfter()`, `NextView.weekEnd`);
- **S4** the player has A and B slots; the CSP `connect-src` lists `injust-media:` for level matching;
- **S5** the release-day dialog is static; ink-in is the one orchestrated motion;
- **S6** the release tone is stored but never shown;
- **S7** Edit › Find… (`⌘F`) and Help › Keyboard Shortcuts (`⌘/`);
- **S8** "Show in Finder" everywhere, never "Reveal";
- **S9** native context menus through one `show-context-menu` action channel.

## Differences from MossyDew

- Desktop app: no server, Docker, OIDC, accounts, sessions or CSRF; the only HTTP is the client of the MossyDew task target (bearer token). Single local user, so no `User`, `OwnerScope` or owner columns; `Preferences` holds the language and appearance.
- Time zone = the computer's, not a per-user setting.
- SQLite via `node:sqlite` with hand-written forward-only SQL migrations and snapshots (no Doctrine, no `down()`); plural table names (`release` is an SQL keyword); repositories map rows ↔ entity state.
- `Transaction.run(work)` (synchronous) replaces `flush()`; commands are serialized by the IPC dispatcher.
- IPC channels replace routes (channel factories replace controller classes); `{ok, error:{type, params, violations}}` replaces problem+json; the renderer re-queries after a write instead of `X-Refresh`; no ApiPreload (IPC is fast; pages show their loading state).
- TypeScript strict / vue-tsc replaces PHPStan; dependency-cruiser replaces deptrac; ESLint + Prettier replace php-cs-fixer; Vitest (on Electron's Node) replaces PHPUnit; Playwright `_electron` replaces browser e2e in Docker.
- Handlers expose `handle()` instead of `__invoke`; ids are branded strings.
- Hash history, desktop-only layout (sidebar, or a rail below 64rem; no tab bar or phone strip), no PWA or service worker.
- Appearance (Match macOS, Light, Dark) through `nativeTheme` instead of user theme presets; French uses *tu* instead of *vous*.
- Local files: library roots, file links, `injust-media://` protocol, read-only guarantee.

## Verification

The `verify-injust-release` skill ([SKILL.md](.claude/skills/verify-injust-release/SKILL.md)) drives the app the way a user does and captures proof.

- **Use**: before saying a change works, drive the feature it touches with the matching file in `.claude/skills/verify-injust-release/features/`.
- **Update**: `features/` lists every feature and every way to reach it. A change that adds, removes, renames or moves anything the user sees or clicks updates it in the same commit.
