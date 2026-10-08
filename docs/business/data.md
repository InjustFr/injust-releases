# Data

- **B1** The live database is `injust-releases.sqlite` in the app's Application Support folder (`~/Library/Application Support/Injust Releases/`; the development build uses `Injust Releases (dev)`). It is **never moved**: only JSON backups and exports go to synced folders, because a synced SQLite file with its write-ahead log would be corrupted by the sync. The database opens in WAL mode with foreign keys on, and a database that fails its integrity check is not opened: the app shows why and offers to show it in Finder. — `index.ts` (userData), `Kernel`, `SqliteDatabase`, `DatabaseDamaged`, `StartupDialog`
- **B6** At startup, pending **migrations** run in order, numbered `0001_…sql` upwards, each in its own transaction:
  - a database written by a **newer** app version is refused first, before anything is changed (the app shows "This database was written by a newer version of Injust Releases." and quits);
  - an existing database is **snapshotted** first (`snapshots/before-migration-<from>-<to>-<time>.sqlite`), and the **5 newest** snapshots of each kind are kept;
  - migrations run with **foreign keys off**, so rebuilding a table never cascades into its children, and they must leave `foreign_key_check` empty, otherwise the app refuses to start;
  - foreign keys are always switched back on afterwards.
  — `Migrator`, `Snapshots`, `DatabaseFromNewerApp`, `MigrationBrokeIntegrity`, `schema_migrations`
