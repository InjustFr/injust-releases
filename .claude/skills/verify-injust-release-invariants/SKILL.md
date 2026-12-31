---
name: verify-injust-release-invariants
description: Checks the promises that protect Louis's data in Injust Release - restore from an export, what commands may delete, Undo, and task sharing with Super Productivity or MossyDew. Run it before finishing any change to SqliteRestorer, ExportTables, Migrator, Snapshots, SqliteTransaction, a delete or remove command, publishing/undo.ts, series/undo.ts, TaskSharing, ApplyTaskJournalHandler, PublishTaskFeedHandler, SyncMossyDewHandler, MossyDewDifference or the Super Productivity plugin's core.ts.
---

# Verify Injust Release's invariants

```sh
.claude/skills/verify-injust-release-invariants/run.sh
```

About a minute. It needs `npm ci` done, and Java 11 or later for the model. One part only: `run.sh restore`, `run.sh data`, `run.sh undo`, `run.sh tasks` or `run.sh model`.

Every check runs the app's own code on Electron's Node, in temporary folders: no window, no network beyond a fake MossyDew on 127.0.0.1, never the database in Application Support.

## What is checked

| Run | Promise | Covers | How far |
| --- | --- | --- | --- |
| `restore` | A restore stopped anywhere leaves the old data or the export, and this install’s backup and sharing settings (MossyDew’s links included). If not, Louis opens an empty app. | `SqliteRestorer.applyPending()`, `JsonPendingRestore`, `Snapshots`, `Kernel.boot()` | Kills (SIGKILL) or fails each of the 79 file and SQL steps of one restore, with the export kept or gone at the next start: 316 runs of the real start |
| `data` | Only a command that deletes takes something away, a refused command changes nothing, and an export restores exactly. If not, songs, posts or lyrics disappear unseen. | the command handlers wired in `Wiring/`, `SqliteTransaction`, `ExportTables`, `SqliteDataDump`, `SqliteRestorer`, the migrations' `ON DELETE` clauses | 80 generated databases, 45 commands each, over about 55 of the commands |
| `undo` | Undo puts a post or a series back as it was. If not, the work Undo promised to keep is gone. | `src/renderer/vue/domain/publishing/undo.ts`, `src/renderer/vue/domain/series/undo.ts`, `PostRows`, `PostShifts`, `PlanQueue`, the post and series handlers, `Series` | Five post actions and three series actions tried after each of 45 commands in 20 generated databases, one test per seed; a last test fails if an action was tried 20 times or fewer over all of them. After the Undo of a series edit, pause or end, the episodes it passed count one number less. The Undo of a series edit or state change pulls back the videos the fill slid (V2). After the Undo of a move that re-anchored a series, of a pause or of an end, a row stored blank may sit on the day of its slot (V2) |
| `tasks` | A tick in Super Productivity, MossyDew or Injust Release reaches the other once. | `Bridge` in `integrations/super-productivity/src/core.ts`, `ApplyTaskJournalHandler`, `PublishTaskFeedHandler`, `TaskSharing`, `EventResolution`, `NodeJournalReader`, `SyncMossyDewHandler`, `MossyDewDifference`, `HttpMossyDewApi` | 100 generated days of 25 steps, the real plugin core against the real handlers; 30 generated runs of 12 ticks and unticks against `tests/support/FakeMossyDew.ts`, each with one request dropped before or after MossyDew acts; one switch to MossyDew and back |
| `model` | Each tick closes its step at most once, and no tick is lost, in every order of ticks, cycles, restarts and switches of target. | the same files, as `model/TaskSharing.tla` | Two steps, three ticks, in every order. The code as it is (`code-*.cfg`): with one switch to MossyDew and back, no restart, and no reopening for "at most once" (T1 and T2 break it beyond that; `code-switch.cfg` reopens once with T1 fixed). With both bugs fixed in the model (`fixed.cfg`): also two restarts and two reopenings |

The seeds are fixed and printed in the test names. `SEED=500 run.sh data` tries other ones. Ids are random ULIDs, so a seed repeats the commands, not the ids.

## Known findings

The app breaks these promises today. Each has a check that passes while the bug is there, and turns red with "no longer happens" once it is fixed. Then delete that check, and delete the filter that keeps its cases out of the main check (`whileSwapping`, `lostProgress`…), so that the promise is checked in full. `SHOW_KNOWN=1 run.sh` prints the cases.

- **T1** A step ticked anywhere, then reopened in Injust Release, is closed again: the plugin sees its task still done with no event left, takes it for a new tick, and journals `done` (`Bridge.reconcileOpen()`, `mapped.event === null`). Breaks T7 of `docs/business/tasks.md`.
- **T2** The plugin writes the journal, then saves its state 2 seconds later (`adapter.ts` `persist()`). If Super Productivity quits in between, the next tick reuses a sequence number Injust Release already counted: it is ignored, and the plugin unticks it.
- **R1** `SqliteRestorer.applyPending()` removes the live database, then renames the new one. An error between the two opens an empty app and says the restore failed; a crash there loses the backup and sharing settings, and the data too if the export can no longer be read. The old data is only in `snapshots/`. Breaks B5.
- **R2** `installBackup()` and `installTaskSharing()` swallow any error, so one failed read turns backups or sharing off without a word.
- **R3** A database that does not open is renamed `injust-releases.corrupt-…`, but its `-wal` file, which holds the last saves, is deleted.
- **U2** Undo of Delete post brings the video back as not shot.

## Reading a result

- **`FAIL` or `×` on a check without KNOWN**: the message names the seed and the command, or the step the restore was stopped at. Open that code first: was it meant to change? If the break is in the app, fix the app. Never widen a filter or the `REMOVERS` table to make it pass, unless `docs/business/` says the new behaviour is right.
- **`× KNOWN … no longer happens`**: fixed, or the scenario no longer runs. Read the test to tell which.
- **`restore`, "error from step N"**: step N of the list that `start.mjs` records. Run the app's restore in your head up to it: what is on disk if it stops there?
- **`data`, "removed posts"**: that command took rows away and is not in `REMOVERS`. Usually an `ON DELETE CASCADE` in a new migration, or a rebuilt table.
- **`data`, "differs from the exported data"**: usually a new table missing from `EXPORT_TABLES`.
- **`model` FAIL**: TLC prints a numbered list of states. Read it as a story: each `<Action>` name is what somebody did (`YouTickInSuperProductivity`, `PluginCycle`), and the lines under it that changed are the effect. `/statechart` tells the same path in plain words. Then replay it in `checks/tasks.test.mjs`, one line per action. If the app does not do it, the model is wrong, not the app.
- **A failure that moves between runs**: something reads the real clock or the order of random ids. Find it before trusting the run.

## When the code changes on purpose

- A new table: the `data` check sees it by itself. A new command: add it to `Player.next()` in `checks/world.mjs`, and to `REMOVERS` if it deletes.
- A new Undo: add it to `POST_ACTIONS` or `SERIES_ACTIONS`, with `offered` copying when the interface offers it.
- A change to the sharing protocol: change `TaskSharing.tla` in step (the table below says which code each part stands for), then run `known-T1.cfg` and `known-T2.cfg` again: the bugs of the code must still be bugs of the model. `fixed.cfg` sets the two constants that stand for a fix.

| In `TaskSharing.tla` | In the code |
| --- | --- |
| `plugin`, `saved` | `PluginState` in `core.ts`, and the copy `persistDataSynced` wrote |
| `journal`, `feed` | `journal.json` and `tasks.json`, as last written |
| `count`, `target`, `Expects` | `TaskSharing`: `journalEpoch` and `appliedThrough`, `target()`, `expects()` |
| `Acknowledged` | `Bridge.acknowledge()` |
| `Reopened`, `Unticks`, `Queues`, `Done` | `Bridge.reconcileOpen()` and `reconcileClosed()`, for one item |
| `PluginSaves` | `persist()` in `adapter.ts`, 2 seconds after a cycle |
| `InjustAppliesAnEvent` | `ApplyTaskJournalHandler.handle()`: the first event not applied yet, in one transaction |
| `MossyDewClosesAStep` | `SyncMossyDewHandler`: an event from MossyDew closes its item and leaves the journal count alone |
| `SavesFirst`, `UnticksReopened` | Not what the code does: each stands for a fix, TRUE only in `fixed.cfg` (and `UnticksReopened` in `code-switch.cfg`) |

Last confirmed against commit `3c4e39b`. Before you trust a pass, look at what moved since:

```sh
git log --oneline 3c4e39b.. -- 'src/main/*/Infrastructure/Persistence/*' 'src/main/*/Infrastructure/Backup/*' 'src/main/*/Application/*' 'src/main/Tasks/Domain/*' 'src/main/Publishing/Domain/*' src/main/Infrastructure/Persistence src/main/Infrastructure/Backup src/main/Application src/main/Domain/Tasks src/main/Domain/Publishing src/renderer/vue/publishing/undo.ts src/renderer/vue/series/undo.ts src/renderer/vue/domain/publishing/undo.ts src/renderer/vue/domain/series/undo.ts integrations/super-productivity/src
```

Move the commit forward only after reading those changes and confirming that the checks and the model still describe the code.

## Not covered

- **`src/main/index.ts` and `adapter.ts`**: their timers and hooks need Electron and Super Productivity. The checks call what they call.
- **The model** leaves out unticking in Super Productivity, refusals and deletions (`tasks` covers unticking), and takes one plugin cycle as one step.
- **Restore on a full disk or a power cut**: a killed process keeps what it wrote, a power cut may not.
- **Stats imports, imports of song folders and clips, files on disk**: no generated command reaches them. `data` links files but never moves them.
- **Left out as weak**: the backup scheduler (one job at a time on the queue; a backup overwriting the export being restored needs the 100 ms before the app exits), the 30 kept backups (one pure function, tested), the plan fill (deletes only blank rows, which the data check leaves out), the stats and header parsers (a wrong read is shown before it is imported).
