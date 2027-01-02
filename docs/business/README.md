# Business rules

Injust Release plans Louis's albums, EPs and singles from the first idea to the release, follows each song's production stages, and links his local files without ever moving or changing them. Each page below holds the rules of one area, with an ID per rule and the classes that enforce it.

| UI term | Code | Page |
|---|---|---|
| Release: Album, EP, Single | `Catalog/Domain/Release` (`ReleaseType`) | [releases.md](releases.md) |
| Release date (D), out, countdown | `Release.releaseOn`, `Release::isOut()`, `Release::daysToGo()` | [releases.md](releases.md) |
| Tracklist, track | `Catalog/Domain/Track` | [releases.md](releases.md) |
| Single of an album or EP, promote, detach; single made from a song | `Release.parentId`, `PromoteTrackToSingleHandler`, `DetachSingleHandler`, `MakeSingleFromSongHandler` | [releases.md](releases.md) |
| Warning | `Planning/Domain/Check/ReleaseChecks` (`*Check`) | [releases.md](releases.md) |
| Song, shelved, finished | `Studio/Domain/Song`, `SongState` | [songs.md](songs.md) |
| Stage (Ideation … Mastering) | `Studio/Domain/Stage`, `DefaultStageTemplate` | [songs.md](songs.md) |
| Progress, current stage | `SongProgress`, `Song::currentStage()` | [songs.md](songs.md) |
| Final master, master version | `Song.finalMasterLinkId`, `MasterVersion` | [songs.md](songs.md) |
| Ink (how dark a title is printed) | `src/renderer/vue/domain/songs/ink.ts`, `InkedTitle` | [songs.md](songs.md) |
| Shelf, coming out, countdown words | `src/renderer/vue/domain/releases/{shelf,countdown,lede}.ts` | [releases.md](releases.md) |
| Release page: flat, facts, tracklist editing, artwork check | `ReleasePage`, `components/release/*`, `src/renderer/vue/domain/releases/{facts,trackLine,artworkCheck,barcode,files}.ts` | [releases.md](releases.md) |
| Songs list (filter, find, order), song page (status line, facts, stages on screen) | `SongsPage`, `SongPage`, `components/song/*`, `src/renderer/vue/domain/songs/{list,stages,traits}.ts` | [songs.md](songs.md) |
| Ink-in (titles darken since last seen) | `src/renderer/vue/domain/songs/inkIn.ts`, `useInkSeen`, `infrastructure/songs/inkSeen.ts`, `useInkIn` | [songs.md](songs.md) |
| Plan, step, deadline, pinned | `Planning/Domain/Plan`, `PlanStep`, `Plan::deadlineOf()` | [plan.md](plan.md) |
| Phase | `PlanPhase` | [plan.md](plan.md) |
| Template (single, EP, album) | `Planning/Domain/Template/*PlanTemplate`, `StepCatalogue` | [plan.md](plan.md) |
| Shoot (photo, video, post-release), shot list, footage folder, new template steps | `SHOOT_KEYS`, `ShootNotes`, `Plan::newTemplateSteps()`, `TemplateUpdateDialog`, `src/renderer/vue/domain/plan/templateUpdate.ts` | [plan.md](plan.md) |
| Gate, needed by, single slot | `Gate`, `GateEvaluator`, `NeededBy` | [plan.md](plan.md) |
| Plan tab: Friday weeks, today rule, release-day row | `src/renderer/vue/domain/plan/{weeks,offsets}.ts`, `components/plan/*` | [plan.md](plan.md) |
| What's next (agenda), overdue, due soon, catch up | `Overview/Application/ShowNext`, `AgendaWindow`, `Deadlines`, `Plan::catchUp()`, `src/renderer/vue/domain/agenda/*` | [plan.md](plan.md) |
| Publishing, post, record, kind of video, rhythm, release week, missed | `Publishing/Domain/*`, `PlanFill`, `PlanQueue`, `PlanReader`, `PlannedPost`, `Post`, `PostKinds`, `ReleaseWeek` | [publishing.md](publishing.md) |
| Campaign start, in rotation, promote, stop promoting, footage | `Campaigns`, `PromotionTimeline`, `SongPromotion`, `Footage` | [publishing.md](publishing.md) |
| Clip, footage library, not sorted, ready, picked for, used, source, guess | `Clip`, `ClipSources`, `ClipState`, `ClipGuess`, `FootageViews` | [publishing.md](publishing.md) |
| Stock (clips left per song), catalogue day | `FootageStock`, `PlannedPost.stockLeft` | [publishing.md](publishing.md) |
| Import clips from a folder, video header | `ClipFolderScanner`, `ImportClipsHandler`, `VideoHeaders`, `NodeVideoHeaders` | [publishing.md](publishing.md) |
| Posting step (a step that is also a post) | `StepPosts`, `PlanStepView.video` | [plan.md](plan.md) |
| Series, episode, cadence, pilot, rhythm series, ready ahead, Series tab | `Publishing/Domain/Series`, `SeriesCadence`, `Episodes`, `SeriesViews`, `SeriesTab` | [series.md](series.md) |
| Publishing settings (every N days, release-week counts, platforms) | `PublishingSettings`, `PostPlatforms` | [preferences.md](preferences.md) |
| File link, kind, missing, relink | `Library/Domain/FileLink`, `FileKindPolicy`, `CachedFileProbe` | [files.md](files.md) |
| Files on a song page, attach, drops | `SongFiles`, `src/renderer/vue/domain/songs/files.ts`, `files/kinds.ts`, `useDropTarget` | [files.md](files.md) |
| Player, A/B, match levels | `usePlayer`, `infrastructure/player/audioDevice.ts`, `AppTransport`, `src/renderer/vue/domain/player/loudness.ts` | [files.md](files.md) |
| Library folder (root) | `Library/Domain/LibraryRoot` | [files.md](files.md) |
| Import song folders, undo import, link suggestions | `ImportSongFoldersHandler`, `UndoSongFolderImportHandler`, `SongFolderClassifier`, `LinkSuggester` | [files.md](files.md) |
| Library page, root banner, import sheet, find files to link | `LibraryPage`, `LibraryBanner`, `ImportWizard`, `LinkSuggestionsDialog`, `useImportSteps`, `src/renderer/vue/domain/library/*` | [files.md](files.md) |
| Stats file, snapshot, as of, unmatched row, remembered match, results, promotion review | `Stats/Domain/StatImport`, `StatFile`, `StatsImportPlanner`, `StatMatcher`, `StatAlias`, `StatFigures`, `Stats/Application/ResultsViews` | [stats.md](stats.md) |
| Task sharing with Super Productivity, task file, journal, the plugin, Settings › Super Productivity | `Tasks/Domain/TaskSharing`, `Tasks/Application/TaskFeed`, `ApplyTaskJournalHandler`, `integrations/super-productivity/` | [tasks.md](tasks.md) |
| Release sheet, field, to fill, check, copy, save as text | `Distribution/Domain/*` (`ReleaseSheet`, `SheetField`, `CopyText`, `SheetText`), `ShowReleaseSheetHandler`, `SaveReleaseSheetHandler` | [sheet.md](sheet.md) |
| Artist identity, genres, release metadata, ISWC, lyrics, declared to SACEM | `ArtistIdentity`, `ReleaseGenres`, `SongMetadata`, `SongLanguage`, `Iswc`, `Lyrics`, `Song::declareToSacem()` | [sheet.md](sheet.md) |
| Contributor (you), writer, PHONO share, credit | `Credits/Domain/*` (`Contributor`, `SongCredits`, `SongWriter`, `ShareBp`, `CreditRole`) | [sheet.md](sheet.md) |
| Header probes (cover, final master) | `MediaHeaders`, `NodeMediaHeaders`, `CachedMediaHeaders` | [sheet.md](sheet.md) |
| Backup, export, restore, migrations, Settings › Backups and Data | `Data/Application/*`, `BackupScheduler`, `NodeBackupStore`, `SqliteRestorer`, `ExportDocument`, `Migrator` | [data.md](data.md) |
| Language, appearance, onboarding, Welcome page | `Preferences/Domain/*`, `WelcomePage` | [preferences.md](preferences.md) |
| Settings page, menus, keyboard shortcuts | `SettingsPage`, `ApplicationMenu`, `ShortcutsSheet`, `src/renderer/vue/domain/shell/shortcuts.ts` | [preferences.md](preferences.md) |

A page is added with the feature that first implements its rules; the links above point at the final set of pages.

## Conventions

- Days are calendar days in the computer's local time zone, and "today" is read on every query (`Today`, `SystemClock`).
- IDs are ULIDs (`Shared/Domain/Id`).
- The app never writes, moves or deletes Louis's files (F1).
- UI is in English and French; docs, code and commits are in English.
- Rule IDs appear only in the docs.
- Update the page in the same commit as the rule.
- **Enforced** means a domain exception refuses the change. **Warned** means a computed warning that never blocks anything.
- Each rule ends with ` — ` and the classes that enforce it. A rule inserted after the app ships gets a suffix (`K6b`) instead of a renumber.
