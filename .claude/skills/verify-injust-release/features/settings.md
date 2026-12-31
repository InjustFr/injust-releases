# Settings, backups and data

Language, appearance, the artist identity, the people credited, library folders, Publishing rhythm, automatic backups, task sharing, data export and restore, and About.

## Sub-features

- `set-language` `Language`: `Follow macOS (<language>)`, `English`, `Français`; toast `Language: <language>.`; the whole UI, the menus and the dates switch.
- `set-appearance` `Appearance`: `Match macOS`, `Light`, `Dark`.
- `set-artist` `Artist`: `Artist name` (as DistroKid prints it; the back cover's ℗ line), `Label` (empty = DistroKid's default); toast `Saved.`
- `set-people` `People you credit`: the list with `you`, `SACEM member`, `N songs`; `Add a person…` (dialog `Add a person`), a person's `Edit…` and `Delete…`.
- `set-library` `Library folders` with `Open Library`.
- `set-publishing` `Publishing`: `Videos` (`Every N days`), `Around each release` (`the day before`, `on release day`, `the day after`, each a count), `Platforms` (`Instagram Reels`, `TikTok`, `YouTube Shorts`), `Post first on`, `Videos per shoot, outside series`; saved at once (`Publishing settings saved.`) and re-plans the posts you have not touched.
- `set-backups` `Backups`: the `Back up automatically` switch (opens a folder chooser the first time), `Folder`, `Choose…`, `Back up now` (disabled with no folder), `Last backup today at <time>.`, `No backup yet.`, `The last backup failed ...`; one file `injust-releases-<day>.json` a day, 30 kept; backups run 10 minutes after a change and once at quit.
- `set-tasks` `Tasks`: `Share tasks with Super Productivity` (`Save the plugin…`, install steps, `Super Productivity read the tasks <when>.`, applied and refused changes) and `Share with` MossyDew (address, token with the hint to name it `Injust Release` in MossyDew › Settings › API access, `Apply`, `Last synced with MossyDew <when>.` or `Not synced with MossyDew yet.`, the failed line, which switching sharing off clears, applied and refused changes).
- `set-data` `Data`: the database file name and size, `Schema version N`, `Show in Finder`, `Export data…` (toast `Exported 16 rows to <file>.`), `Restore from export…` (alert `Restore from an export?`, `Choose an export…`, restart, toast `Your data was restored from the export: 16 rows.`, `The restore didn't happen: ...`).
- `set-about` `About`: versions line (`Injust Release <app>. Electron ... SQLite ...`), `Credits and licences ›`, `Keyboard shortcuts ›`.
- `menu-backup` File › Back Up Now, ⇧⌘B (toast `Choose a backup folder first.` with none), Export Data…, Restore From Export….
- `quit-backup` the extra backup written when quitting after a change.

## How to get to it (user POV)

- Sidebar `Settings`, ⌘, , Injust Release › Settings…, `#/settings`.
- Backups and data: File menu and ⇧⌘B.
- Help › Open Data Folder and Show Log File open Finder on the data folder and the log.

## Driving it with Playwright

Preconditions: empty sandbox; folders and export paths under `sandbox`; `answerDialogs(app, [path])` for every native chooser.

- **Sections.** level-2 headings `Language`, `Appearance`, `Artist`, `People you credit`, `Library folders`, `Publishing`, `Backups`, `Tasks`, `Stats connections`, `Data`, `About`.
- **Appearance.** `getByRole('radio', { name: 'Dark' })`; `Match macOS` restores.
- **Language.** `getByRole('combobox', { name: 'Language' })` › option `Français`: heading `Réglages`.
- **Backups.** folder `join(sandbox.home, 'Nextcloud', 'Injust', 'injust-releases-backup')` (a fake path inside the sandbox): `getByRole('region', { name: 'Backups' })` says `No folder chosen yet.`; stub the dialog, click the `Back up automatically` switch (`aria-checked=true`), click `Back up now`: toast `Backed up to Nextcloud › Injust › injust-releases-backup.`; the folder holds `injust-releases-2026-10-08.json` with the song titles.
- **Export and restore.** `Data` region › `Export data…` (stub a path): toast `Exported 16 rows to ...`; create another song; `Restore from export…` › `Choose an export…` with `const exited = app.waitForEvent('close')`; relaunch with `launch(sandbox)`: toast `Your data was restored from the export: 16 rows.`; only the exported songs remain and `snapshots/before-restore-*` exists in `sandbox.userData`.
- **Tasks.** the `Share tasks with Super Productivity` switch shows `Save the plugin…`; the journal folder is inside the sandbox.
- **Stored result.** `preferences` table (language, appearance, artist, publishing); the backup file on disk.

## Gotchas

- Restore quits the app: the old `page` is dead after it.
- `16 rows` depends on the seeded rows; assert the song titles first.
- Never choose a real folder in a dialog stub; MossyDew sharing sends data to its address: leave it off.
- Appearance follows `nativeTheme`; the e2e launch uses `colorScheme: null` so it is not forced.
- The quit-time backup runs only when something changed after the last backup.
- Backups and database never go in a synced folder (the page says so in `Data`).

## Stats connections

See [stats.md](stats.md), Instagram connection, YouTube connection (`settings-stats-youtube`) and TikTok connection (`settings-stats-tiktok`).
