# Releases

> Every day below is a calendar day in the **computer's time zone** (`Today`). "D" is the release date.

- **R1** A release has a **title** (1–120 characters after trimming and collapsing spaces) and a **type**: Single, EP or Album. — `Release::create()`, `Release::rename()`, `Title`, `EmptyReleaseTitle`
- **R2** The **release date D** is optional. A release without one is **unscheduled**: only its **pinned** steps have deadlines (P2), and the release itself is never overdue. — `Release::reschedule()`, `Day`
- **R3** A release is **out** once D ≤ today. Nothing else marks a release as released: moving D into the future makes it upcoming again. — `Release::isOut()`
- **R4** The countdown is the number of days from today to D (0 = release day; negative = out; none without D). — `Release::daysToGo()`
- **R5** Each release has a **tone** from the 8-colour palette (berry, honey, moss, fjord, heather, blossom, lichen, rust). A new release takes the next colour in palette order, counted from the number of releases; one can also be given. A single promoted from a release takes its parent's tone. The tone is stored but not shown (design amendment S6). — `ReleaseTones::next()`, `CreateReleaseHandler`, `PromoteTrackToSingleHandler`
- **R6** The **UPC** is optional: 12 or 13 digits, spaces removed. A UPC identifies one product, so **two releases cannot share one**: an EP that contains songs from earlier singles has a UPC of its own. An empty value clears it. — `Upc`, `InvalidUpc`, `EditReleaseHandler`, `DuplicateUpc`, unique index `releases_upc`
- **R7** The **cover** is a link of kind artwork or visual **attached to the release**, with a previewable image type (PNG, JPEG, WebP, GIF). Unlinking it clears the cover. A cover whose file is missing on disk is not offered to the views (`coverLinkId` is null), and the choice is kept. A cover that stops qualifying, because its kind changes (F11) or it is relinked to a file that is not a previewable image or to a folder (F8), is cleared. — `Release::chooseCover()`, `Release::canBeCover()`, `Release::recheckCover()`, `LinkChoices`, `FileTypes`, `CoverMustBeAnImage`, `CoverNotLinkedToRelease`, `ReleaseViews`, FK `releases.cover_link_id ON DELETE SET NULL`
- **R8** **Release day** is celebrated once:
  - The first What's next view on or after D announces the release; acknowledging it records `celebratedAt`. When several releases wait, the earliest one is announced first. Acknowledging a release that is not out is refused, and acknowledging it again keeps the first record.
  - A release **created with a D before today** (back catalogue) is recorded as celebrated at creation and starts with an empty plan (P1). D = today is release day: the plan is generated and the celebration is shown.
  - Rescheduling to a future day clears the record.
  - On screen it is the **release-day dialog** on What's next (design S5, static, no choreography): "Untitled EP is out." (or "Untitled EP came out on Friday 17 September 2027." when opened later), the songs and length ("5 songs, 21 min."; a single gives none) with "Out today, {date}.", the flat **pressed** (sleeve 14rem, without the proof's dashes: no empty artwork frame, UPC box or "–:––"), "Next on the plan: {step}, {date}." (the first open step from today, else the first late one, else "Every step of this release is closed."), and Continue. Continue, Esc or closing acknowledges it; the next waiting release follows.
  — `Release::celebrate()`, `Release::reschedule()`, `ReleaseLaunch`, `ShowNextHandler` (`celebration`), `AcknowledgeReleaseDayHandler`, `ReleaseNotOut`, `CelebrationLayer`, `celebrationCopy()` (`releases/celebration.ts`), `ReleaseFlat` (`pressed`)
- **R9** **Deleting a release** deletes its tracklist, its plan and its file links (**never the files on disk**). Its songs are kept, and its singles become standalone singles that keep their date, plan and track. — `DeleteReleaseHandler`, FKs `tracks/plan_steps/file_links ON DELETE CASCADE`, `releases.parent_id ON DELETE SET NULL`
- **R10** **Changing the type** is refused when it would break K6 or K9. Otherwise it reconciles the plan (P5). — `ChangeReleaseTypeHandler`, `Plan::reconcile()`

## Tracklist and singles

A song belongs to the catalogue, not to a release. An album and its singles share the same song, with the same stages, files, final master and ISRC.

- **K1** A **tracklist** numbers its tracks 1..n without gaps. A song appears **at most once** per release; adding appends it at the end. — `Release::addTrack()`, PK `tracks(release_id, song_id)`, `SongAlreadyOnRelease`
- **K2** A song can be on **any number of releases** (album, its single, a later live EP). — `Track`, `ReleaseRepository::containing()`
- **K3** Reordering must list exactly the current songs: the same number of ids, **no duplicates**, and the same set. Otherwise it is refused. — `Release::reorderTracks()`, `TracklistMismatch`
- **K4** Adding a **shelved** song to a release unshelves it, whether it is added, created on the release or promoted to a single. — `AddTrackHandler`, `AddNewSongToReleaseHandler`, `PromoteTrackToSingleHandler`
- **K5** Removing a track renumbers the rest. It is **refused when a single attached to this release carries the song**: detach or delete the single first. — `Release::removeTrack()`, `RemoveTrackHandler`, `TrackIsASingle`, `SongNotOnRelease`
- **K6** Only a **single** can have a **parent release**, and the parent must be an **EP or album**. Singles have no singles. — `Release::attachTo()`, `SingleParentMustBeEpOrAlbum`, `OnlySinglesHaveParents`, CHECK `parent_id IS NULL OR type = 'single'`
- **K7** **Promote to single** creates a Single titled like the song, with the parent's tone, the parent as parent, the song as its only track, and a plan launched like any new release (P1).
  - A date given by Louis is used as is. A date before today enters a back-catalogue single: celebrated, with an empty plan.
  - The **default date** is the deadline of the parent's next unfilled single slot (X4). When every slot is filled, it is the Friday on or before the **latest scheduled single's day + 28**, pulled back to the Friday on or before **the parent's D − 28** when it would fall later than that. With no slot and no scheduled single, it is the Friday on or before the parent's D − 28.
  - There is **no default** (the single is created unscheduled, and the dialog asks for a date) when the parent has no D, or when the default would fall before today.
  - The release page shows the default as `nextSingleDate`, with `nextSingleSlot` (the slot's rank, or null for the fallback) so the dialog can say where it comes from.
  - A song is promoted **at most once** per parent: no other single of that parent may carry it.
  — `PromoteTrackToSingleHandler`, `SingleSchedule::defaultDate()`, `ReleaseLaunch`, `SingleFamily::ensureValid()`, `SongAlreadyASingle`, `SongNotOnRelease`, `SingleParentMustBeEpOrAlbum`
- **K8** A single's D is **strictly before** its parent's D when both are set. This is enforced on both sides:
  - scheduling the single on or after the parent's day is refused;
  - moving the parent to a day on or before one of its singles is refused, unless "move the singles too" shifts every scheduled single **that is not out** by the same number of days (their plans follow through P3);
  - a shift that would move a single that is not out to today or earlier is refused, and nothing moves: it would count as released (R3) and be celebrated without having happened;
  - clearing the parent's D and setting it again shifts nothing, because there is no old D to measure from: move the singles first.
  — `SingleSchedule::ensureBefore()`, `SingleSchedule::shift()`, `RescheduleReleaseHandler`, `PromoteTrackToSingleHandler`, `AttachSingleHandler`, `SingleNotBeforeParent`, `SingleShiftedIntoThePast`
- **K9** A single with a parent cannot become an EP or album (`OnlySinglesHaveParents`). An EP or album with singles cannot become a single (`ReleaseHasSingles`). — `ChangeReleaseTypeHandler`, `Release::retype()`
- **K10** **Detaching** a single makes it standalone. It keeps its D, its plan and its track. Detaching a standalone single changes nothing. — `Release::detach()`, `DetachSingleHandler`
- **K11** A single attached to an EP or album (promoted, attached from the back catalogue, or a single created on its own) is valid when:
  - it has a track, and its first track's song is on the parent's tracklist;
  - none of its songs that are on the parent is carried by another single of that parent (so a song is a single of its parent once);
  - its D is before the parent's D, or either D is missing (K8).
  - Attaching a single that already has a parent moves it to the new one.
  One domain policy checks this family on attach, on promote, and after every tracklist change of an attached single (add, add a new song, remove, reorder).
  — `SingleFamily::ensureValid()`, `SingleFamilies` (Application), `AttachSingleHandler`, `PromoteTrackToSingleHandler`, `AddTrackHandler`, `AddNewSongToReleaseHandler`, `RemoveTrackHandler`, `ReorderTracksHandler`, `Release::attachTo()`, `SingleParentMustBeEpOrAlbum`, `OnlySinglesHaveParents`, `SingleHasNoTracks`, `SongNotOnRelease`, `SongAlreadyASingle`, `SingleNotBeforeParent`
- **K12** An attached single **keeps its song as its first track**: removing that track (its last one included) or reordering another track before it is refused; detach or delete the single instead. Its other tracks (B-sides) can be added, removed and reordered freely. Otherwise its song could leave it and be promoted again, a song that is not on the parent could lead it, and a trackless single would fill a slot. — `SingleFamily::ensureLeadKept()`, `SingleFamilies::editTracklist()`, `SingleNeedsItsSong`

## Checks

Checks are computed on every read and never stored. They never block anything. A check that needs a D, a plan step or a single that the release does not have says nothing.

- **W1** D is not a **Friday** (the industry release day). Its one-click fix moves an upcoming release to the Friday before D, or to the Friday after when the one before is today or earlier, never into the past. — `NotFridayCheck`, `suggestedFriday()` in `dates/days.ts`, `WarningList`
- **W2** The **type does not match the tracklist** under the streaming thresholds:
  - Single: 1–3 tracks, each under 10 min, total under 30 min.
  - EP: 4–6 tracks with a total under 30 min, or 1–3 tracks with one of 10 min or more and a total under 30 min.
  - Album: 7 or more tracks, or a total of 30 min or more.
  - With unknown durations, only the track counts are compared (1–3 Single, 4–6 EP, 7 or more Album). An empty tracklist is not judged (W4).
  — `ReleaseTypeClassifier`, `TypeMismatchCheck`
- **W3** Some tracks have **no duration**. This is information only; W2 then uses counts. — `DurationsMissingCheck`
- **W4** The release has **no tracks**. — `NoTracksCheck`
- **W5** The **lead single** (the parent's earliest scheduled single) comes out less than **42 days** (6 weeks) before its parent. Later singles are judged by W6 and W7 instead. — `SingleTooCloseCheck`
- **W6** Two releases that are **not out** and have a D are less than **28 days** apart, whatever their type or parent. Spotify takes one pitch at a time and only for an unreleased song, so a release can be pitched only once the previous one is live; four weeks is also the usual spacing of waterfall singles. The warning is shown on the later release, and on both when they share a day. — `ReleasesTooCloseCheck`
- **W7** The single filling slot *n* is scheduled **after the slot's deadline** (X4). The warning is shown on the parent. — `SingleAfterSlotCheck`
- **W8** A track's song has its Mastering stage done but **no final master** linked, or its chosen final master is **missing on disk** (F7, the set comes from `LinkReader::missing()`, backed by `CachedFileProbe`, and reaches the check as `ReleaseCheckContext.missingLinks`). — `FinalMasterMissingCheck`, `ReleaseCheckContext.missingLinks`, `LinkReader::missing()`, `ReleaseViews`
- **W9** The release is out but some of its songs still have **open stages**. This is information only and offers "Complete stages" (G7). — `OpenStagesAfterReleaseCheck`
- **W10** An EP or album includes a song that is already **out as a single** (any single release that is out and carries it) and has **no ISRC recorded**. Copy it from DistroKid so the release reuses it and the streams stay together. — `IsrcToReuseCheck`
- **W11** The release is not out, **less than 7 days away**, and its Spotify pitch step is still open: Spotify no longer takes the pitch. — `PitchWindowClosedCheck`
- **W12** The release is not out, **less than 21 days away**, and its DistroKid upload step is still open: DistroKid asks for a release date at least three weeks out for playlist consideration. — `UploadTooLateCheck`

The thresholds (42, 28, 7, 21) are constants in their check classes, each tested on both sides of the boundary.

The warning codes, their severity and the parameters each one sends (the renderer translates `warnings.<code>`; `{expected}` is the type key, translated with `releases.types.<type>`, and `{weekday}` is the ISO weekday, 1 = Monday, sent with the `{day}` itself). Titles are not unique (S1), so a warning that points at a song or a single also sends its id (`songId`, `singleId`), which the release page uses to flag the right track and to open the right song or single:

| Code | Rule | Severity | Params |
|---|---|---|---|
| `not_friday` | W1 | warning | `weekday`, `day` |
| `type_mismatch` | W2 | warning | `expected`, `count`, `minutes` |
| `durations_missing` | W3 | info | `count` |
| `no_tracks` | W4 | warning | — |
| `single_too_close` | W5 | warning | `single`, `singleId`, `days` |
| `releases_too_close` | W6 | warning | `first`, `second`, `days` |
| `single_after_slot` | W7 | warning | `single`, `singleId`, `deadline` |
| `final_master_missing` | W8 | warning | `song`, `songId` |
| `final_master_not_found` | W8 | warning | `song`, `songId` |
| `open_stages_after_release` | W9 | info | `count` |
| `isrc_to_reuse` | W10 | warning | `song`, `songId`, `single`, `singleId` |
| `pitch_window_closed` | W11 | warning | — |
| `upload_too_late` | W12 | warning | — |

## Release views

- The **Releases** list is ordered like the shelves: releases without a date (newest first), then upcoming releases (furthest first), then releases that are out (most recent first). `overdueCount` counts the late plan steps of every release. Each summary counts the plan's steps, the closed ones (gates included, X2), the overdue ones (D2), and gives the next open deadline from today on. — `ListReleasesHandler`, `PlanViews`
- A release page lists its tracks with their songs, the single carrying each track, its singles, its plan (P9 order, with gates), and:
  - `pitchCandidates`: the tracks whose song is on no other release that is out by the pitch day, and none at all once the release itself is out. The pitch day is the deadline of the release's `spotify_pitch` step, or today when that step has no deadline or its deadline has passed. So the EP of the demo story (pitch due 2027-08-20) does not offer LSFU, whose single is out on 2027-07-30 (C1);
  - `reusedIsrcs`: the tracks whose song is also on another release that is out, with the recorded ISRC (or none) and the first such release;
  - `deliveredToDistributor`: the DistroKid upload step is done (P13);
  - `durationSeconds` only when every track has a duration.
  — `ShowReleaseHandler`, `ReleaseViews`, `PitchCandidates`, `CatalogIndex`
- The **Releases** page shows two shelves, Albums and EPs, then Singles. A sleeve's size gives the format (album 12rem, EP 10rem, single 7rem, three quarters of that in a narrow window), and the sleeves of a shelf stand on one line with their captions below. Each shelf runs: releases without a date, upcoming releases (furthest first), a **today rule** (only when the shelf holds both upcoming and released items), then released ones (most recent first). A caption gives the title, "{type}, {date}", the countdown, the late steps and the parent ("From Untitled EP") or the number of singles. The lede counts the releases coming and out. — `releases/shelf.ts`, `ReleasesPage`, `ReleaseShelf`, `ShelfItem`
- The **countdown** is written in words: no D, "No date yet"; more than one day, "in 78 days"; 1, "Out tomorrow"; 0, "Out today"; −1 to −27, "Out for 12 days"; −28 or less, "Out since Sep 2027". — `releases/countdown.ts`
- A release page's **lede** joins a type clause ("EP of 5 songs," / "Single from Untitled EP," / "Single,"), a date clause from the same table ("out Friday 17 September 2027, in 78 days."), and the late steps ("One step is late."). A single whose gap to its parent's D is a whole number of weeks says "7 weeks before the EP" instead of the countdown. Without D the lede is "EP of 5 songs. No release date yet." ("Single from Untitled EP. No release date yet.", or only "No release date yet." for a standalone single). — `releases/lede.ts`, `ReleasePage`
- **Coming out**, in the sidebar, lists the releases that are not out and have a D, soonest first, at most 4 (then "All releases"), with the countdown and the late steps. Unscheduled releases are named on What's next instead. — `comingOut()` in `releases/shelf.ts`, `AppSidebar`, `ComingOutItem`
- **New release** asks for a title, a type and an optional D. The tone is never chosen in the UI (R5, S6). A D before today enters a back-catalogue release (R8, P1) and the dialog says so before it is created. A D that is not a Friday shows the nearest Friday as a one-click suggestion and never blocks; W1 still applies afterwards. For a D after today the suggestion is never today or earlier (it takes the next Friday instead), so one click cannot turn an upcoming release into one that is out (R3). Creating opens the new release. — `NewReleaseDialog`, `ReleaseDateHint`, `suggestedFriday()` in `dates/days.ts`
- **Set release date** and **Change release date** use the same date field and hint. When the release has scheduled singles that are not out, "Move the singles too" sends `shiftSingles` (K8); removing the date is confirmed first; a release already uploaded to DistroKid shows the P13 notice. — `RescheduleDialog`
- The **release page** has three tabs, Overview, Plan and Files (`?tab=`, ⌘⌥1–3). The Plan tab names its late steps and the Files tab counts the release's files and those on its steps. The title strip offers Set or Change release date and a menu: Edit release… (title, UPC, notes), Change type…, Attach to an EP or album… (standalone singles), Detach from {parent} (singles of an EP or album, after a confirmation), Restore template steps (P7), Show folder in Finder (when a folder is linked) and Delete release…. — `ReleasePage`, `EditReleaseDialog`, `useReleasePage`
- **Overview** lays the release out as its print flat: the back cover (the tracklist, the legend "Titles darken as songs get finished.", the total time once every duration is known, "℗ {year of D} {artist name}" once D is set ("Injust" until the artist name is set, U1), and the UPC drawn as an EAN-13 or UPC-A barcode once assigned), the spine (title and wordmark) and the front (the cover, or an empty proof frame with a button to link the artwork). Below 46rem of width the flat turns compact (the back takes the room, the front shrinks to 11rem). Each track gives its number, its inked title (a link to the song), then "Final master 2." when the song is finished with its final master, otherwise its current stage and its needed-by day (red with the days late when overdue), "Single, Fri 30 Jul." when a single carries it, and the W8 flags; a disc plays the final master (or opens it in the default app when it can't play here, or offers to locate it when it is missing), and the duration, or "–:––". — `ReleaseFlat`, `SleeveBack`, `SleeveSpine`, `SleeveFront`, `TrackRow`, `UpcBox`, `releases/trackLine.ts`, `releases/barcode.ts`
- The **facts** beside the flat (or below it in a narrow window) give the type with its fit line ("5 songs, 21 min: fits an EP.", "5 songs. 4 have no duration yet." with W3, or the W2 sentence with Change type; nothing for an empty tracklist, which W4 reports), the date and countdown, the singles with their date and their gap to the release ("7 weeks before"), the parent of a single with Detach, the masters ("1 of 5 final"), the UPC (a click edits it), the release folder with Show in Finder, and the cover's file name with its artwork check. Under them, **Next on the plan** lists the late steps, then the next three open ones, ticking in place. The page then shows the **checks** (W1–W12, each with its action: use the Friday before (or the Friday after, when the Friday before is today or earlier and the release is not out, R3), change the type, open Songs, add songs, change the single's or the release date, open the song, open the tracklist, skip the pitch step, open the plan) and the release **notes**, saved when the field loses focus. — `ReleaseFacts`, `NextOnPlan`, `WarningList`, `ReleaseNotes`, `releases/facts.ts`
- **Artwork check**: once the cover image has loaded, a square of at least 3000 × 3000 px is "Ready for DistroKid"; a smaller square or an image that is not square is flagged, in the facts and on the cover's row of the Files tab. Linking the artwork (button or drop on the front) links the files to the release and makes the first previewable artwork or visual the cover. — `releases/artworkCheck.ts`, `SleeveFront`, `ReleaseFiles`
- **Tracklist editing**: "+ Add songs" (or `n`) opens a search of every song not on the release, grouped In progress, Ideas (shelved songs included) and Finished, with "Add “…” as a new song" last; Enter adds and keeps the list open. Tracks reorder by drag or ⌥↑/⌥↓ (one `reorder-tracks`; a refused order is put back). Removing a track (menu or ⌫) needs no confirmation and offers Undo, which adds it back at its position in one `add-track` (`position`); a track carried by a single is refused with a link to the single (K5). Once the release is uploaded (P13), the first tracklist change shows the DistroKid notice above the flat for the session. Right-clicking a track opens its menu: Open song, Mark as single… (EP and album tracks no single carries), Open the single, Remove from {release}. — `SleeveBack`, `AddSongsCombobox`, `releases/addSongs.ts`, `ui/reorder.ts`, `useReleasePage`
- **Mark as single** (from a track's menu, the Singles fact, or a gate note) starts at `nextSingleDate` and says where it comes from: the lead slot ("7 weeks before the EP."), the second slot, the fallback ("4 weeks after the last single…"), or no default ("Untitled EP has no release date yet…"). The not-Friday hint applies; a past date enters the single as already out. The single gets its own plan (25 steps), and the toast opens it. — `PromoteSingleDialog`, `releases/promote.ts`
- **Attach to an EP or album** lists the EPs and albums to choose from; K11's refusals show under the field. — `AttachSingleDialog`
- The **Files** tab groups the release's links as Folder, Artwork, Visuals, Notes and Other, then the files linked to plan steps ("On Press kit updated"). The cover is tagged with its artwork check, previewable images offer Use as artwork, missing files offer Locate…, **Find files in {root}** opens the link suggestions of the library folder (a menu button when there are several, hidden when there is none), and files can be dropped anywhere on the page to link them to the release (a step row or the front panel takes the drop for itself). — `ReleaseFiles`, `FindFilesMenu`, `useLinkSuggestions`, `releases/files.ts`, `useDropTarget`, `LocateDialog`
- Right-clicking a sleeve opens the **native context menu** (design amendment S9): Open, Set or Change release date, Change type…, Show folder in Finder (only when a folder is linked to the release), and Delete release… after a confirmation (R9; for a single of an EP or album, the confirmation counts its plan's steps). — `useReleaseActions`, `useContextMenu`, `show-context-menu`

