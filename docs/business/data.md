# Data

- **B1** The live database is `injust-releases.sqlite` in the app's Application Support folder (`~/Library/Application Support/Injust Releases/`; the development build uses `Injust Releases (dev)`). It is **never moved**: only JSON backups and exports go to synced folders, because a synced SQLite file with its write-ahead log would be corrupted by the sync. The database opens in WAL mode with foreign keys on, and a database that fails its integrity check is not opened: the app shows why and offers to show it in Finder or to restore an export (B5). Only a failed integrity check (`DatabaseDamaged`) or a migration that broke foreign keys (`MigrationBrokeIntegrity`, B6) gets that dialog. A database from a newer app gets its own (Show in Finder, Quit), and any other start failure (a migration that failed and was rolled back, a full disk during the snapshot, a bug) says the app couldn't start and offers only Show Log File and Quit, never Restore, which would replace intact data with an older export. — `index.ts` (userData), `startupFailureOf()` (`src/main/StartupFailures.ts`), `Kernel`, `SqliteDatabase`, `DatabaseDamaged`, `MigrationBrokeIntegrity`, `StartupDialog`
- **B2** **Automatic backup** is opt-in and needs a folder, chosen in a dialog that the app opens itself (choosing it turns backups on). The folder may be synced, and may sit inside a library root: the import, the suggestions and Find skip it (I1, I7, F8).
  - It writes `injust-releases-YYYY-MM-DD.json` (one file a day, overwritten the same day) as a hidden, uniquely named `.part` file (`.injust-releases-YYYY-MM-DD.json.<uuid>.part`) that is synced to disk and then renamed, so a half-written file is never uploaded. The part file is created exclusively and never through a link (`O_CREAT | O_EXCL | O_NOFOLLOW`), so a planted symlink or a file of Louis's that happens to end in `.part` is never followed, truncated or replaced; a part file left by a crash is removed at the next backup (only regular files with exactly that hidden pattern).
  - It runs **10 minutes** after the last change (checked every minute, through the same queue as every other command), and once when the app quits, synchronously, without delaying the quit or a macOS logout. Back up now runs it at once. A backup is not itself a change.
  - It keeps the **30 newest** backup files and deletes older files with exactly that name pattern (`injust-releases-YYYY-MM-DD.json`), and nothing else.
  — `BackupScheduler`, `BackUpNowHandler`, `ChooseBackupFolderHandler`, `ConfigureBackupHandler`, `NodeBackupStore`, `BackupFiles`, `index.ts`
- **B3** A failed backup is recorded (when, and why) and shown in Settings. Back up now reports it; a scheduled or quit backup only records it. It never blocks or delays quitting, and it is not retried in the same quit. Backups cannot be turned on without a folder the app can write to. The reason recorded is an error key: the app's own (`data.backup_folder_unavailable`…) or `shared.unexpected` for anything else (a disk error, a permission), which is written to the log; Settings translates it and never shows a raw system message. — `Preferences::recordBackupFailure()`, `BackUpNowHandler::attempt()`, `Logger`, `BackupNotConfigured`, `BackupFolderUnavailable`, `settings/backupStatus.ts`
- **B4** **Export** writes the full JSON to the path chosen in a save dialog opened by the app (default name `injust-releases-export-YYYY-MM-DD.json`); `.json` is appended when missing. It uses the same exclusive hidden `.part` file and rename as backups, so a file next to the target is never touched. — `ExportDataHandler`, `exportDataChannel`
- **B5** **Restore** replaces all data from an export, after confirmation, at the next start:
  - the app checks the chosen file, records it (`restore-pending.json` in its data folder) and relaunches;
  - before opening the database it reads and checks the file again, loads it into a fresh database migrated to the export's schema, migrates it to the current one, and checks its foreign keys and integrity;
  - only then it saves the current database in its snapshots (`snapshots/before-restore-<time>.sqlite`; a database that cannot be opened is renamed `injust-releases.corrupt-<time>.sqlite` instead) and swaps the new one in;
  - exports from a newer app version are refused (`data.newer_export`); older ones are migrated; a file that is not an export, that lacks one of the B7 tables or has another one, or whose rows do not fit the tables, is refused (`data.not_an_export`, naming the file) before anything is recorded, so an empty `tables` can never wipe the data;
  - the **backup settings stay those of this install** (on or off, the folder, the last backup and its error): an export's `backup_enabled` and `backup_folder` are ignored, because a backup folder only ever comes from the dialog the app opens (B2). Restoring into a fresh install leaves backups off;
  - the **Super Productivity sharing state stays that of this install** too (T11): the `task_sharing` row is never in an export and is copied from the live database into the restored one, so the plugin keeps talking to the same instance and converges on the restored data; a fresh install keeps sharing off;
  - if anything fails, the current data stays and the error is shown once at the next start.
  When the database fails its integrity check at start, the startup dialog offers the same restore.
  — `RestoreFromExportHandler`, `SqliteRestorer` (`keepInstallTaskSharing`), `JsonPendingRestore`, `ExportDocument`, `ExportShape`, `EXPORT_SHAPE`, `NotAnExport`, `ExportFromNewerVersion`, `RestoreBrokeIntegrity`, `ErrorMapper` (via `Kernel`), `SessionView.bootNotice`, `StartupDialog`
- **B6** At startup, pending **migrations** run in order, numbered `0001_…sql` upwards, all in **one transaction**: if any of them fails, or the batch leaves `foreign_key_check` non-empty, the whole batch is rolled back and the database stays at its previous version, so the next start refuses it again instead of opening half-migrated data:
  - a database written by a **newer** app version is refused first, before anything is changed (the app shows "This database was written by a newer version of Injust Releases." and quits);
  - an existing database is **snapshotted** first (`snapshots/before-migration-<from>-<to>-<time>.sqlite`), and the **5 newest** snapshots of each kind are kept;
  - migrations run with **foreign keys off**, so rebuilding a table never cascades into its children, and they must leave `foreign_key_check` empty, otherwise the batch is rolled back and the app refuses to start;
  - foreign keys are always switched back on afterwards.
  — `Migrator`, `Snapshots`, `DatabaseFromNewerApp`, `MigrationBrokeIntegrity`, `schema_migrations`
- **B7** The export format is `{format: "injust-releases", schemaVersion, appVersion, exportedAt, tables}`, pretty-printed with 2 spaces so that Nextcloud diffs stay readable. `schemaVersion` is the highest applied migration, and the tables depend on it: `library_roots`, `songs`, `stages`, `releases`, `tracks`, `plan_steps`, `file_links` and `preferences` from version 1, with `promotion_marks` and `posts` (between `file_links` and `preferences`) from version 3 (`0003_publishing.sql`), `stat_imports`, `stat_rows` and `stat_aliases` (after `posts`) from version 5 (`0005_stats.sql`, N14), then `contributors`, `song_writers` and `song_credits` (after `stat_aliases`, before `preferences`) from version 6 (`0006_release_sheet.sql`, which also adds the artist identity to `preferences`, the genres to `releases` and the release metadata, lyrics and SACEM day to `songs`); each is a list of rows exactly as stored (column name → value, in column order). A restore requires exactly the tables of the export's own version, loads them into a database migrated to that version, then migrates it to the latest, so every export made before Publishing still restores (no marks, no posts, default publishing settings), every export made before Stats restores with no stats, and every export made before the release sheet restores with nobody credited and every new column empty. `task_sharing` (version 4, `0004_task_sharing.sql`) is never exported: it belongs to this install (T11). — `SqliteDataDump`, `ExportTables`, `EXPORT_SHAPE`, `ExportDocument`, `SqliteRestorer`
- **B8** **Save the plugin…** (Settings › Super Productivity) writes the Super Productivity plugin, a zip bundled with the app (`out/sp-plugin/` in development, the app's resources when packaged), to the path chosen in a save dialog opened by main (default `~/Downloads/Injust Releases for Super Productivity.zip`); `.zip` is appended when missing. It uses the same exclusive hidden part file and rename as an export (B4), works whether sharing is on or off, and a copy of the app without the zip says so before any dialog opens (`tasks.plugin_unavailable`). — `SaveSuperProductivityPluginHandler`, `saveSpPluginChannel`, `BundledPluginArchive`, `NodeBackupStore`, `PluginUnavailable`
- **B9** **Save as text…** on a release's sheet writes the sheet as plain text (U15) to the path chosen in a save dialog opened by main (default name "{release title} release sheet.txt"); `.txt` is appended when missing. It uses the same exclusive hidden part file and rename as an export (B4); a canceled dialog writes nothing. — `SaveReleaseSheetHandler`, `saveReleaseSheetChannel`, `SheetText`, `NodeBackupStore`

## Backups and data on screen

- **Settings › Backups**: the switch **Back up automatically** turns backups on; with no folder yet it opens the folder dialog first, and canceling it leaves backups off. **Choose…** picks another folder (B2), shown as "Nextcloud › Injust › injust-releases-backup". Under the policy sentence, a status line says "Last backup today at 09:12.", "No backup yet." or, in ember, "The last backup failed today at 09:12: Can’t write backups to …. Check that the folder is still there, or choose another." (B3; the recorded error is translated when it is one of the app's own). **Back up now** (also File › Back Up Now, ⇧⌘B) runs it at once and names the folder in its toast; it is disabled while backups are off, and the menu then says to choose a folder first. A scheduled backup refreshes the page when it finishes. — `SettingsPage`, `useDataActions`, `settings/backupStatus.ts`
- **Settings › Data** shows where the live database is, its file name and size, and **Show in Finder** (the data folder), then the reason it stays out of Nextcloud (B1). **Export data…** (also File › Export Data…) opens the save dialog in main and its toast counts the rows and names the file (B4). **Restore from export…** (also File › Restore From Export…) asks first ("Everything in Injust Releases is replaced by the export you choose…"), then opens the file dialog in main; the app restarts and a toast says how many rows were restored, or why the restore did not happen (B5). — `SettingsPage`, `useDataActions`, `AppShell` (boot notice)

## Export format

```json
{
  "format": "injust-releases",
  "schemaVersion": 3,
  "appVersion": "0.1.0",
  "exportedAt": "2026-10-08T07:00:00.000Z",
  "tables": {
    "library_roots": [],
    "songs": [],
    "stages": [],
    "releases": [],
    "tracks": [],
    "plan_steps": [],
    "file_links": [],
    "promotion_marks": [],
    "posts": [],
    "preferences": []
  }
}
```
