# Injust Releases

Local macOS app (Electron) where Louis (the artist Injust) plans albums, EPs and singles from the first idea to the release, and links his local files without moving them. UI in English and French; code, docs and commits in English.

Architecture and conventions mirror `~/Sites/mossyleaf-studio/mossydew` (read its `CLAUDE.md` when in doubt), ported to Electron and TypeScript.

Business rules live in [`docs/business/`](docs/business/README.md): read the relevant page before touching a domain concept, and update it in the same commit when a rule changes.

## Commands

`npm run dev` · `npm test` · `npm run test:unit` · `npm run test:integration` · `npm run typecheck` · `npm run lint` · `npm run depcruise` · `npm run e2e` · `npm run build` · `npm run dist` · `npm run icons` · `npm run qa` (must pass before every commit).

No Docker: tests run on the host, on Electron's own Node (`ELECTRON_RUN_AS_NODE`), so integration tests hit the exact SQLite (`node:sqlite`) that production uses. The home `~/CLAUDE.md` Docker rule is about front-api and does not apply here.

- Unit and integration tests use temp dirs only (`tests/support/TempDir`, `TestKernel` with `FrozenClock` and `FakeNative`). Never point a test at `~/Music` or `~/Nextcloud`.
- e2e (`tests/e2e`, Playwright `_electron`) launches the built app with a temp `HOME` and userData. The env overrides below are honoured **only when unpackaged**:
  - `INJUST_E2E=1` (window invisible: transparent, click-through, hidden from Mission Control, not throttled, so Playwright and screenshots work without ever showing a window on Louis's screen; accessory activation policy, saved bounds ignored, restore exits instead of relaunching);
  - `INJUST_E2E_VISIBLE=1` shows the e2e window (inactive) for local debugging only. Agents and scripts never set it, and never launch the app any other way (`npm run dev`, `npm start`, plain `electron .`): every launch goes through Playwright `_electron` with `INJUST_E2E=1`;
  - `INJUST_USER_DATA_DIR`, `INJUST_NOW` (an `OffsetClock`), `INJUST_SYSTEM_LANGUAGES` (comma-separated, replaces `app.getPreferredSystemLanguages()`, which ignores `LANG` on macOS);
  - `ELECTRON_RENDERER_URL` (set by `electron-vite dev`).
- Playwright emulates `prefers-color-scheme: light` unless launched with `colorScheme: null`; the fixture does that so the appearance follows `nativeTheme`.
- A fresh database opens the Welcome page (A4). The e2e helper `mainWindow(app)` completes onboarding through `complete-onboarding` and reloads on What's next; pass `{ onboard: false }` to test the first run.

## Architecture

- Processes: main (database, files, native APIs), sandboxed preload (`window.injust`: invoke, on, pathForFile), Vue renderer (hash router), served from `app://renderer/` in production.
- Main is an onion: Domain → Application → Infrastructure / Presentation, plus the composition root `src/main/{index,Kernel}.ts`. `npm run depcruise` enforces the layers.
- One use case = one command + one handler (`Application/<Context>/<UseCase>/`) = one IPC channel factory (`Presentation/Ipc/<Context>/<UseCase>Channel.ts`, kebab-case name, valibot schema inside). `Kernel.boot` lists the channels explicitly. Known exceptions (spec §10.1): the native action channels with no data (`choose-paths`, `open-external`, `open-data-folder`, `open-licences`, `show-context-menu`, `set-page-context`) call a `Presentation/Native` port directly, with no Application handler; `open-linked-file` and `reveal-linked-file` share the `ResolveLinkedFileHandler` query and differ only in the Shell call; `OpenLinkedMediaHandler` serves the `injust-media://` protocol, not a channel.
- Channel kinds: query (followable), scan (disk walks, never followed), command (serialized by the `CommandQueue`), action (native, no data change).
- Contexts: Catalog (releases, tracklists, singles), Studio (songs, stages), Planning (plans, gates, agenda), Library (file links, roots, import), Preferences, Data (export documents), Publishing (promotion marks, post records and the computed publishing plan, `docs/business/publishing.md`). Publishing reads Catalog, Studio, Planning and Preferences and nothing imports it back (dependency-cruiser `publishing-is-downstream`).
- Wire types in `src/contract/` (views, channels, envelope, events, bridge). The renderer imports them as types only. The catalogues that main will also need (`steps`, `stages`, `postKinds`: titles, hints, names) live in `src/contract/catalogues/<lang>/*.json`; the renderer loads them into vue-i18n next to its own namespaces (`i18n/index.ts`), and the parity test covers them.
- Errors: domain exceptions carry a key and params, one class per file in `Domain/<Context>/Exception/`, each extending its aggregate's abstract base (`InvalidRelease`, `InvalidSong`, `InvalidPlan`, `InvalidFileLink`, `InvalidLibraryRoot`, `InvalidPreferences`, `InvalidExport`, `InvalidPost`, `InvalidPromotion`; only `Shared` ones extend `DomainException` directly, checked by `ExceptionHierarchy.test.ts`); the dispatcher maps them to `{type, params, violations}`, and the renderer translates `errors.<type>` (`translateError`, through the one `translatorOf()` translator, which writes a `{day}` param as "Fri 30 Jul 2027" except in `shared.invalid_day`, where it is what Louis typed). Validation keys come from the valibot issue messages (`Presentation/Ipc/Payload.ts`).
- After a successful command the renderer re-runs the queries it follows (`useApi().change`). An Undo is one command too: `add-track` takes a `position`, `add-stage` a `status` and `notes`, and `add-plan-step` a `pinnedOn`, `notes` and `status`, so a restore is never half-applied. Attaching a file to a stage or to its song is one command as well (`attach-file-link`, `FileLink::retarget()`), never link + edit + unlink.
- Query handlers that need facts from several aggregates read one `CatalogReader.snapshot()` (releases, songs, plans, file links, library roots) and index it (`Application/Catalog/CatalogIndex`); files are probed afterwards through `LinkReader` (the cached `FileProbe` port, 30 s, cleared on focus and after link commands), so a view is one consistent snapshot.
- Library: a link stores a root id and a relative path, or an absolute path (`LinkLocation`); the absolute path is derived. Paths from the window are canonicalised by `FileSystem::canonical()` (native `realpath` + NFC) and only read. `injust-media://link/<id>` (`Presentation/Protocol/MediaRequest`) serves only linked playable or previewable files, with ranges, and CORS only for the app's own origin.
- Song views read the snapshot too: a song's needed-by days (X3) come from the gated steps of every release that lists it (`NeededBy`, cached per index by `CatalogIndex::neededBy()`). What's next is built by `AgendaViews` from the same index.
- The publishing plan is computed, never stored (V2): `PublishingPlanner` (pure, `Domain/Publishing`) walks from the earliest day of the data to today + 56, and `CatalogIndex::publishing(today)` memoises it per snapshot (which carries the posts, the promotion marks, the publishing settings and the clock's zone), so `show-publishing`, `show-next`, `show-song` and `show-release` each compute it once. Only Louis's actions are rows: `promotion_marks` (start or stop per song and day) and `posts` (a record of a generated post by its slot key, or a post he added). Post commands resolve a key (`r:<day>`, `w:<release>:<offset>:<n>`, or an added post's id; never `s:<step>`, which goes through the step channels) against a fresh plan inside their transaction. `tests/unit/Domain/Publishing/golden/scenarios.json` is the reference model's output for the four worked examples of the spec: the planner must reproduce it row by row.
- `electron` is imported at runtime only in `Presentation/Native/Electron*.ts`, `Presentation/Window/` and `Presentation/Protocol/`. `Kernel.ts` never imports it; `TestKernel` boots it with `FakeNative`.
- Renderer:
  - Overlays are mounted once in `AppShell` and opened through singleton composables: `useReleaseDialogs` (new release, set or change the date, change type), `useSongDialogs` (add song, add to a release, song details), `useLinkEditor`, `useConfirm` (`ConfirmHost`, Reka AlertDialog, the safe button focused) and `useToast` (one optional action, such as Undo).
  - Row menus are a `MenuEntry[]` (`vue/ui/menu.ts`): `RowMenu` shows it as the `⋯` dropdown, and right-click sends the same items to the native menu through `useContextMenu` and the `show-context-menu` action (S9; ids from `ROW_MENU_IDS` in the contract, labels already translated).
  - Files render as `FileRow` / `FileChip` (states ok, missing, playing, loading); `useFileActions` builds their visible action and menu from `files/fileActions.ts`, and pages pass the handlers they own (play, locate…).
  - "Today" is the `today` of the views (`useToday`, fed by `list-releases`), not the renderer clock. Dates go through `useDayFormat` (`dates/days.ts`: "Fri 17 Sep", "Friday 17 September 2027").
  - Pure modules (`dates/`, `agenda/`, `releases/`, `plan/`, `songs/`, `player/`, `files/`, `ui/`, `forms/`, `publishing/`) carry the display rules and have Vitest tests beside them, with view fixtures in `vue/testing/fixtures.ts`.
  - `IconButton` has no single root element (Reka `TooltipRoot`), so a parent's scoped class on it never matches: style it from an element the parent owns or through `:deep()`, and keep every control inside the title strip `no-drag` (checked by e2e).
  - Field limits come from `forms/limits.ts`, never a literal. The renderer's copies of domain tables (limits, the F3 kind table, versioned and cover kinds, musical keys, plan phases, ISRC normalisation, the window background, the kinds of video with their footage sources, the platforms and the publishing settings ranges in `publishing/`) are checked against the Domain by `tests/unit/Renderer/DomainMirrors.test.ts`: change both sides together.
  - The release page provides `useReleasePage()` (its view, its dialogs and the actions its rows share) to the flat, the plan and the files tab; page dialogs (mark as single, attach, add/edit/move step) live in `ReleasePage`, global ones (edit release, locate) in `AppShell`. `useInkIn` runs the ink-in on the back cover from `songs/inkSeen.ts` (localStorage `injust.inkSeen.v1`, display memory only).
  - `usePlayer` holds two slots, A and B, each an `<audio>` element (`crossOrigin` anonymous) routed through a Web Audio `GainNode` (S4); `AppTransport` docks under `main` while something is loaded and playback continues across pages. Match levels fetches each link once through `injust-media://` and measures its RMS (`player/loudness.ts`). `useDropTarget` gives the innermost drop target the file drag (the window refuses drops elsewhere). `useLocate` opens `LocateDialog` (scan, relink, offer the siblings).
  - The song page provides `useSongPage()` (its view, edit mode, stage filter, stage actions, linking, play, compare, attach) to `StageList`, `StageRow`, `SongFiles` and `AttachLinkDialog`. `useSongDialogs` opens Add song (optionally with a title), Add to a release and Song details (`SongEditor`, focused on the clicked fact); `useLinkEditor` opens `EditLinkDialog` (rename, version, kind) for any file row. Links added in the session are remembered by `useLinkFiles` (`isFreshLink`) for the "New" tag.
  - Library overlays are global too: `useImportWizard` (`ImportWizard`, the import sheet and its report with Undo; `isFreshSong` tags the new songs), `useLinkSuggestions` (`LinkSuggestionsDialog`) and `useLibraryRoots` (`RootNameDialog`, plus relocate, remove and Show in Finder for roots). `LibraryBanner` sits in the shell's banner row while a root is not found.
  - Menu commands (`onMenuCommand`) are handled in `AppShell` (new song or release, import, back up, export, restore, shortcuts) or by the page that owns them (Link Files on song and release pages, Find on Songs). `AppShell` tells main whether the page links files (`set-page-context`, which enables File › Link Files…), shows the boot notice of a restore once, and opens the shortcuts sheet on `?` (`useShortcuts`). Backups, export and restore go through `useDataActions`, shared by Settings and the menu.
  - vue-i18n's `postTranslation` collapses the doubled full stop that a French abbreviated date ("juil.") leaves at the end of a sentence (`i18n/stops.ts`).
- Appearance is `system | light | dark` (design amendment S1): main sets `nativeTheme.themeSource`, Chromium flips `prefers-color-scheme`, and `tokens.css` follows. There is no theme class or attribute on `<html>`.

## Rules

- No comments in code, templates, CSS or SQL (ESLint `local/no-comments`, `conventions.test.ts`).
- Entities: private state, named constructors, `restore`/`toState`, intention-named mutators, no setters. `now`/`today` are passed in.
- Value objects validate in their named constructors. Enums are `as const` objects; there is no TS `enum`.
- Strict TypeScript; no `any`, no non-null assertions; `import type` for types.
- Never write, move, rename or delete user files. Write APIs only in `Infrastructure/{Persistence,Backup,System}`. No `child_process`, no `shell.trashItem`. ESLint enforces it elsewhere in `src/main`: static `fs` imports limited to read APIs, no `node:sqlite`, `node:module` or `node:worker_threads`, no dynamic `import()` of those, no `require`, no `getBuiltinModule`/`dlopen`/`process.binding` (`tests/unit/Conventions/ReadOnlyLint.test.ts` keeps the guard honest).
- **No channel accepts a path the app writes to.** Write destinations come only from dialogs that main opens itself (`choose-backup-folder`, `export-data`, `restore-from-export`). Paths from the window are only read, after `fs.promises.realpath` + NFC. The page cannot save files itself: `will-download` is cancelled in `index.ts` and the File System Access pickers are off (`disableBlinkFeatures: 'FileSystemAccessLocal'` in `MainWindow`).
- Open only allowlisted file types (`FileType.openable`); everything else is Reveal only. `open-linked-file` re-reads the file at that moment (realpath, stat, type) and opens the real path, never trusting the stored link alone.
- The media protocol serves only linked files by id. Never add a path-based file read to the renderer bridge. No `v-html`.
- Env overrides (`ELECTRON_RENDERER_URL`, `INJUST_*`) are honoured only when `!app.isPackaged`.
- No hardcoded UI strings (vue-i18n, EN and FR, same keys, checked by `i18n/parity.test.ts`); French uses *tu*, `’`, `« »` and a no-break space before `: ; ? !`. Reka UI for every widget (no native select, checkbox or date input); Lucide icons sized in rem through CSS; BEM `<style scoped>`; rem only; colours only from `tokens.css` (hex allowed in SVG drawings); exactly one bold motion moment (ink-in) honouring `prefers-reduced-motion`; self-hosted fonts (Jost, Literata); no AI-generated images; every third-party asset in `docs/assets.md` **and** on `/credits` (`src/renderer/vue/credits/credits.ts`, whose test fails when a package the app imports has no credit).
- Tests: a unit test per rule, an integration test per handler against a real SQLite file, e2e for journeys.
- Commits: one per feature, conventional messages, **no co-author or attribution lines**.

## Data

userData `~/Library/Application Support/Injust Releases/` (dev: `Injust Releases (dev)`). The live database `injust-releases.sqlite` never moves and never goes in a synced folder. Backups (opt-in) are JSON in the chosen folder, written 10 min after the last change (checked every minute on the `CommandQueue`) and once, synchronously, in `before-quit`; exports go to the path of main's save dialog (`Infrastructure/Backup`). Migrations are numbered SQL in `src/main/Infrastructure/Persistence/Sqlite/migrations/` (`0001_initial_schema.sql` holds every table), forward-only, and **shipped**: Louis enters real data since 2026-10-08, so a committed migration is never edited, renumbered or deleted, and its hash in `tests/integration/Infrastructure/ShippedMigrations.test.ts` is never changed. Change the schema with a new numbered migration (rebuild a table when a constraint changes) and add its hash to that test in the same commit. Code names a schema version through `SchemaVersions.ts` (e.g. `PUBLISHING_SCHEMA_VERSION`, read from the migration's file name), never a literal; the tables of an export follow its own version (`ExportTables.at()`, B7). Before a migration lands, export a populated database of the version it migrates from into `tests/support/exports/v<N>.json` (`SqliteDataDump` through `TestKernel`, never Louis's data): `Migrations.test.ts` migrates each fixture forward and checks that every row is kept, and `ExportFixtures` loads them into a test database. Migrations are run with foreign keys off and checked with `foreign_key_check`; a database from a newer app is refused first, and a snapshot is taken before migrating an existing database. A restore from an export is applied at the next start (`SqliteRestorer`, before the database opens; the outcome is `SessionView.bootNotice`).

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

- Desktop app: no server, HTTP, Docker, OIDC, accounts, sessions or CSRF. Single local user, so no `User`, `OwnerScope` or owner columns; `Preferences` holds the language and appearance.
- Time zone = the computer's, not a per-user setting.
- SQLite via `node:sqlite` with hand-written forward-only SQL migrations and snapshots (no Doctrine, no `down()`); plural table names (`release` is an SQL keyword); repositories map rows ↔ entity state.
- `Transaction.run(work)` (synchronous) replaces `flush()`; commands are serialized by the IPC dispatcher.
- IPC channels replace routes (channel factories replace controller classes); `{ok, error:{type, params, violations}}` replaces problem+json; the renderer re-queries after a write instead of `X-Refresh`; no ApiPreload (IPC is fast; pages show their loading state).
- TypeScript strict / vue-tsc replaces PHPStan; dependency-cruiser replaces deptrac; ESLint + Prettier replace php-cs-fixer; Vitest (on Electron's Node) replaces PHPUnit; Playwright `_electron` replaces browser e2e in Docker.
- Handlers expose `handle()` instead of `__invoke`; ids are branded strings.
- Hash history, desktop-only layout (sidebar, or a rail below 64rem; no tab bar or phone strip), no PWA or service worker.
- Appearance (Match macOS, Light, Dark) through `nativeTheme` instead of user theme presets; French uses *tu* instead of *vous*.
- Local files: library roots, file links, `injust-media://` protocol, read-only guarantee.
