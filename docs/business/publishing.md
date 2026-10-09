# Publishing

> A **post** is one short vertical video (Instagram Reels first, then TikTok and YouTube Shorts) planned on a day. The **publishing plan** is computed from the data, like a deadline: only what Louis does to a post is stored. D is a release date; days are in the computer's time zone.

## Promotion

- **M1** A release's **campaign start** is the day of its `cover_reveal` step, or of its `presave_live` step when the cover reveal is skipped or missing, or D − 21 when both are. A step's day here is its deadline, or the day it was done when that is earlier (V5), so a cover already revealed keeps the campaign where it started when D moves later. Only a release with D and a plan that is not empty has one (a back-catalogue release has none, P1). — `Campaigns`, `StepPosts`
- **M2** A song is **in rotation** on a day when it is not shelved and the latest of its **start events** and **stops** on or before that day is a start. Start events are the campaign starts of the releases that list it and the starts Louis set; stops are the ones he set. On one day, a campaign start comes first, then his start, then his stop. A song on no planned release (back catalogue, an idea) joins only by hand. There is no automatic end. — `PromotionTimeline`
- **M3** **Promote** sets a start on a day Louis picks, today by default, up to a year ahead. A song already in rotation that day is unchanged. A song whose campaign starts later joins earlier. — `SongPromotion`, `StartPromotionHandler`, `PromotionDayOutOfRange`
- **M4** **Stop promoting** sets a stop on a day Louis picks, **today** by default, up to a year ahead ("until a certain point"): from that day the song gets no rhythm post, and its untouched rhythm posts from that day go to other songs. A stop set ahead can be taken back (**Keep it in rotation**, a start on the same day, which removes it). A campaign start of a release that lists the song, **after** the stop day, brings it back that day. Stopping a song that is not in rotation on that day changes nothing. A start and a stop never share a day: setting one removes the other on that day, which makes every Undo exact (a song promoted today and stopped today has no mark left). — `SongPromotion`, `StopPromotionHandler`, `PromotionTimeline`, `PromotionDayOutOfRange`
- **M5** A **shelved** song (S5) is never in rotation from its shelved day and cannot be promoted (`promotion.song_shelved`); unshelving it restores its marks' effect. Deleting a song deletes its marks and its post records (**never any file**). Release-week and posting-step posts belong to their release, so a stopped or waiting song still has them (V4, V5). — `PromotionTimeline`, `ShelvedSongNotPromotable`, FK `ON DELETE CASCADE`
- **M6** A song's **promotion state** is **in rotation** since a day (with the day a stop set ahead takes effect), **waiting** (the day it joins, and the release whose cover reveal brings it in, or none for a start set ahead), **stopped** on a day (with the day and release of a later campaign that brings it back), or **not promoted**. The Publishing view lists the songs in rotation (by their next post), then the waiting ones (by join day), the stopped ones coming back (by return day), then the songs **recently out but not in rotation** (a release out in the last 84 days, newest first; display only, the plan is unchanged), and apart the stopped ones without a return. — `PromotionTimeline`, `PublishingViews`

## The publishing plan

- **V1** A post has a **kind** (below) and usually one song. It goes up first on the first platform of the settings (A5), then on the others the same day. A post is **rhythm**, **release week**, **posting step** or **added** by Louis. Its status is to do, in progress, done (published) or skipped. — `PlannedPost`, `Post`
- **V2** The **publishing plan is computed**, never stored, from: the calendar, the settings, the releases (D, type, tracks, creation order), the plans (posting steps, shoots, pre-save), the songs (shelved), the promotion marks and the records. The same data always gives the same plan. **Marking a post (done, in progress, skipped, reopened) never changes another post**, with one exception: ticking a posting step done **before its deadline** puts its video on that day (V5). Only planning changes change other posts: songs joining or stopping, releases, tracklists, shoots and the pre-save step, the settings, and a post's song, kind or day. The plan reads today only for footage: it does not change when the day changes, except that a shoot that becomes late stops counting as planned footage (V7). — `PublishingPlanner`, `CatalogIndex`
- **V3** **Rhythm**: one rhythm post on every day whose day number (days since 1970-01-01) is a multiple of the rhythm N (**2** by default: every even day), when at least one song is in rotation that day, outside every release week's quiet days (V4) and unless a posting step takes it (V5). The grid comes from the calendar, so adding a song, stopping one or moving a release never shifts another rhythm day. — `RhythmGrid`
- **V4** **Release week**: every release with D, a plan that is not empty and at least one track has, when the settings ask for any, its own posts and no rhythm post from D−2 to D+2 (its **quiet days**).
  - The **new songs** are its tracks, in tracklist order, whose song is on no other release with an earlier D (all its tracks when none is new); the **focus song** is the first of them.
  - Day before (default 1): the focus song, Countdown; further posts take the next new songs, Teaser.
  - Release day (default 3): morning, the focus song, Out now; midday, the focus song, Story of the song for a single, Track by track for an EP or album; evening, Performance, the focus song for a single, the next new song for an EP or album. With 2 posts: morning and evening; with 1: morning.
  - Day after (default 1): Lyric clip, the focus song for a single, the new song after the evening's for an EP or album; further posts, the next new songs, Story of the song.
  - A single uses its focus song everywhere. Songs repeat in tracklist order when there are fewer new songs than posts.
  - When release weeks overlap, a day keeps at most **3** release-week posts: those of the release whose D is that day first, then the release with the later D, then the one created first.
  — `ReleaseWeek`, `PublishingPlanner`
- **V5** **Posting steps** (P15): each of Cover revealed, Tracklist revealed, Snippet posted and Clip or live video posted that has a deadline, on a plan whose release has at least one track, is also a post: Cover reveal, Track by track, Teaser or Performance, with the release's focus song (V4).
  - Its **day** is the step's deadline; once the step is **done**, the day it was done when that is earlier. A video posted early counts on the day it went out, and when D moves later a video already out stays where it went out. A step done late, by catch-up (P12) or on its deadline keeps its deadline.
  - It takes the place of the first rhythm day from its day within the rhythm (for every 2 days: that day or the next) that has no record, so the pace stays one video every N days.
  - Posting steps are never capped and keep their step's status, deadline and lateness. One whose day falls in **another** release's quiet days is still planned there and names that release, so Louis can move the step and keep that release day to its own videos.
  — `StepPosts`, `RhythmGrid`, `PublishingPlanner`, `PlanViews`
- **V6** **Which song** gets a rhythm post: among the songs in rotation that day (M2), leaving out those already featured that day by another post unless that leaves none, the song with the highest **weight × days since its last post**. Every post of the song counts, whatever its status, and a song counts from the day before it joined (or joined again) when that is later. Weight by **phase**: no release of the song out yet **2**; up to 28 days after its latest release out **3**; 29 to 84 days **2**; later **1** (catalogue). Ties go to the higher weight, then the longer wait, then the song whose newest release has the later D, then the song created first, then the lower song id (songs imported together can share their creation time). A lead single is fresh again when its EP comes out. — `Rotation`, `PromotionPhases`
- **V7** **Which kind**: the song walks the list of its phase (below), starting after the kind of its previous rhythm post in that phase (at the top when none). It skips kinds whose **footage** is not available that day, and avoids the kinds of its own last two posts and the kind of the post just before (any song) while another kind is available. By-hand kinds are never chosen. Studio, screen, photo, the artwork and the day itself are always available; a **video shoot** (or **post-release shoot**) source is available to a song when a planned release that lists it has that step **done** on or before that day, or **open, not late, and due at least 7 days before** that day (time to edit), or when no planned release that lists the song has that step at all (plans made before H1, back catalogue). **A kind that only comes from a shoot (a shoot-only kind, J9) follows the footage library from its catalogue day for that song: it is available on a day only when clips of it are left that day, or when a shoot of one of its sources whose release has no clip of the song from that shoot yet is done on or before that day, or open, not late, and due at least 7 days before it.** The Pre-save call also needs a release of the song not yet out whose pre-save step is done or due by that day. — `Rotation`, `Footage`, `FootageStock`, `PostKinds`
- **V8** **Records**: a post is stored only when Louis acts on it.
  - Marking a generated post in progress, done or skipped stores it with its current day, song and kind; marking it to do stores nothing. A stored post changes status in place; done and skipped record `completedAt`, reopening clears it. Every write to an open, unmoved slot record first sets its day to its slot's current day.
  - A **done or skipped release-week post stays on the day it was closed** when D moves, and takes the place of a rhythm day there, like a posting step. Its slot is not planned again at the new day. Reopening it puts it back on its slot's day. An open one follows D.
  - **Edit** sets the song (any song, or none with a title), the kind (by-hand kinds included), a title (1–120 characters; empty shows the kind's name) and notes (≤ 2000).
  - **Move** sets another day within a year of today. A rhythm or release-week post moved off its day is **moved**: its slot is not planned again elsewhere. Saving a post with the day it already has (Save, Undo) is not a move: it stays moved or unmoved as it was.
  - **Add** creates a post on any day within a year of today, with a song or a title. An added post can be created with clips to pick (`clipIds`, at most 12), which is how Undo of a delete gives the clips back; a used clip refuses the whole command (`clip.used`).
  - **Delete** is allowed for added posts and for records whose post the plan no longer generates; a generated post is skipped instead (`post.generated_not_deletable`). The clips picked for the deleted post are released (J10).
  - **Back to the plan** deletes the record of a generated post: it becomes generated again.
  - A closed record whose slot the plan no longer generates keeps its day, song, kind and status and still counts in the history; only an open one is shown as "No longer in the plan".
  - A posting step's post is its step: its status, title, notes and day are the step's (P15), never a record.
  — `Post`, `SetPostStatusHandler`, `EditPostHandler`, `MovePostHandler`, `AddPostHandler`, `DeletePostHandler`, `ResetPostHandler`, `EmptyPost`, `GeneratedPostNotDeletable`, `PostDayOutOfRange`
- **V9** **Keys**: every post has a key that never changes: `r:<day>` for a rhythm post, `w:<release>:<offset>:<n>` for a release-week post (offset −1, 0, +1 from D; n its order on D−1 and D+1, and its moment on D: 0 morning, 1 midday, 2 evening), `s:<step>` for a posting step, the record's id for an added post. Commands address posts by key, so an edited release-week post follows a rescheduled D, and a note on the evening post stays on it when the release-day count changes. — `PostKey`, `ReleaseWeek`
- **V10** A post is **missed** when it is open and its day has passed, except posting steps, which are late like any step (D2). Missed is not late: it is never counted in the late counts, leaves What's next after its day and can still be marked done, skipped or moved. The Publishing view lists the missed posts of the last 14 days, and every open posting step past its deadline (`PublishingView.late`, whatever its age, until it is ticked), as What's next does. — `PlannedPosts`, `PublishingViews`, `AgendaViews`
- **V11** **Range**: the Publishing view shows posts from today to today + 56 and the missed posts of the last 14 days; What's next lists the open posts (not posting steps, which are steps there) from today to next week's Friday, and counts the open posts due today. The plan itself is computed from the earliest day of its data (the first day a song joined, the first release-week or posting-step post, the first record), never from today, so the same data gives the same choices on any day. — `PublishingViews`, `AgendaViews`, `PublishingPlanner`
- **V12** **Order** within a day: release-week posts (V4 order), posting steps (catalogue position), the rhythm post, then moved, added and out-of-plan records (by creation, then id). What's next lists a day's stages, then steps, then posts. — `PublishingPlanner`, `AgendaViews`
- **V13** Release-day posts are labelled **morning**, **midday** and **evening**; no time of day is stored (E9). — `ReleaseWeek`, `WeekMoment`

## Footage library

A **clip** is a video file link plus a `clips` row for its tags and marks, keyed by the link id (`file_links` is unchanged): every video already linked to a plan step, a song or a stage is in the library, **not sorted**, with no migration of rows.

- **J1** A **clip** is a linked **video file** (`.mp4`, `.mov`, `.m4v`; F4) on a plan step, a song or a stage (a video on a release is not a clip). The **footage library** lists every one, found or missing (F7), with its tags and marks. Linking a video the usual way adds it to the library, not sorted; unlinking it removes it, with its row. Files are never copied, moved or changed. — `Clip`, `ClipFacts`, `ClipSources`, `ShowFootageHandler`, FK `clips.link_id ON DELETE CASCADE`
- **J2** A clip's **source** follows what it is linked to: the video shoot, its shot list or "Teasers edited" step → the video shoot; the post-release shoot or "Post-release clips edited" → the post-release shoot; the photo shoot → photo; another plan step → other; a song or one of its stages → studio. A clip is **ready** from the local day its link was added, or from the day its step was done when that is earlier. — `ClipSources`
- **J3** A clip has at most **one song** and **one kind of video** (by-hand kinds included). A clip without a kind is **not sorted**: it can be opened, picked and marked used, but the plan never counts it. A clip without a song is listed under "Any song" and never counts in a song's stock. A row with nothing left in it (no song, kind, pick or used day) is deleted. — `Clip`, `TagClipHandler`
- **J4** **Import clips from a folder** (on a plan step or a song) reads the chosen folder and its subfolders up to **3** levels below it, at most **2 000** entries, skipping hidden folders, packages and the backup folder, and lists the video files in French alphabetical order with numbers compared as numbers (each by its real path; a symbolic link is listed under its own name and linked at its target). A file that is already a clip anywhere (same path) is listed as already in the library, with what it is on, and not imported again. Each new file shows its guessed song and kind (J5) and, for the first **300**, its duration and orientation when its header can be read. Importing scans again (the preview is not trusted, I3), links each requested file that is still there to the target through the `LinkWriter` (kind Visual), stores the tags sent, and links the folder itself to a plan step when no Folder link of that path is on it yet and **Link the folder too** is asked. The report counts the clips imported and those already in the library, and lists the files skipped (no longer there, or not a video); **Undo** removes the import's links (and so their rows). Nothing in the folder is written. — `ClipFolderScanner`, `PreviewClipImportHandler`, `ImportClipsHandler`, `UndoClipImportHandler`, `LinkWriter`
- **J5** **Guesses** come only from the clip's path relative to the chosen folder, without its extension, accents and apostrophes, split into words (letters and digits apart; camelCase split), lower-cased. The **kind** is the first row of the table below one of whose words or word sequences appears; the **song** is, among the songs of the target (the release's tracks for a plan step, the song for a song), the one whose title's words appear in a row (the longest title wins, two titles of the same length guess none), else the one whose initials (two letters or more, "snh" for She Needs Help) appear as a word when no other of these songs has the same initials, else the target's only song, else none. A guess is a default in the import sheet, never applied without Louis seeing it. — `ClipGuess`
- **J6** **Pick a clip** for a post: any post of the publishing plan (rhythm, release week, posting step, added), open or done. A post can take several clips (a montage, at most 12 at once); a clip goes with one post: picking it for another post moves it there. A **used** clip cannot be picked (**enforced**, `clip.used`): mark it unused first. **Set a post's clips** replaces the post's whole list and refuses a clip picked by another post (`clip.picked_elsewhere`; moving is a single pick's job, so its Undo stays exact). Picking changes neither the post nor the clip's tags; a pick is kept by the post's key (V9), so it stays with the post when the post is ticked, edited, moved or sent back to the plan. — `Clip`, `PickClipHandler`, `UnpickClipHandler`, `SetPostClipsHandler`, `ClipAlreadyUsed`, `ClipPickedElsewhere`
- **J7** A clip is **used** when the post it is picked for is **done**, from that post's day: ticking the post anywhere (Publishing, What's next, its plan step, Super Productivity) marks the clip used, and reopening the post un-marks it, because "used" is read from the post and never stored for picks. **Mark as used** records a day (today up to ten years back) for a clip posted outside the app; **Mark as unused** clears it. A picked clip cannot be marked by hand (**enforced**, `clip.picked`): tick its post or unpick it. — `ClipStates`, `MarkClipUsedHandler`, `ClipPicked`, `ClipDayOutOfRange`
- **J8** A clip's **state** reads, first that applies: **used** (by hand, or picked by a done post), **picked** (by an open post, or a skipped one: a skipped post keeps its clips until Louis unpicks them or reopens it), **not sorted**, **ready**. A pick on a post that no longer exists (its release was deleted) counts as no pick; marking such a clip used clears it. — `ClipState`, `ClipStates`, `FootageViews`
- **J9** **Stock**: for a song and a **shoot-only kind** (one whose sources are all shoots: Teaser, Pre-save call, Countdown, Story of the song, Guitar playthrough, Bass playthrough, Mood clip, Lyric clip, Out now, Track by track, Performance, Stripped version, How to play the riff), the **catalogue day** is the earliest ready day of the song's clips of that kind; before it nothing changes. From it, the clips **left** on a day are the song's clips of that kind ready by that day, not marked used on or before it and not picked by any post, minus the posts of that song and kind from the catalogue day up to that point of the plan that have no picked clip, whatever their status (each one is assumed to take a clip, as V6 counts a skipped post as its turn). A post's status never changes the stock. Each planned post of a governed song and kind carries the clips left before it (`stockLeft`). V7 reads the stock. — `FootageStock`, `Footage`, `Rotation`, `PublishingPlanner`
- **J10** **What else changes a clip**: deleting a song clears the song of its clips (their picks and marks stay); deleting a post Louis added, or a record no longer in the plan, releases the clips picked for it (V8); **Back to the plan** keeps the picks (the key does not change); deleting a release deletes its plan steps' links (F2), so their clips leave the library, never the files. — `DeletePostHandler`, `ClipRepository`, FK `clips.song_id ON DELETE SET NULL`
- **J11** Clips are never played or previewed in the window: they open in their default app (F10), and the library shows only what their header says: duration and orientation. The header is read by positional reads of at most **64** top-level boxes, then `moov` when it is at most **16 MB** (`mvhd`, and `tkhd` of the first track whose handler is `vide`; a 90° or 270° matrix swaps width and height), read-only, cached in memory by real path, size and modification time (500 entries); a malformed or truncated file reads as unknown. — `VideoHeaders`, `CachedVideoHeaders`, `NodeVideoHeaders`
- **J12** A post shows its picked clips, and an open post of a governed song and kind without a pick says how many are left (**pick**) or that none is (**none left**); a done one without a pick asks which clip went out (**which**). A plan step with clips, the Publishing shoots and the song page count them ("14 clips, 9 ready."). The **Super Productivity** task of an open post or posting step (T2) ends with the same line ("Clip: snh_gtr_take3.mov.", "2 guitar playthroughs of She Needs Help ready.", "No guitar playthrough of She Needs Help left."), so the task changes (`rev`) when a clip is picked or the stock runs out; ticking the task in SP marks its clips used through J7, with no new event type. — `PublishingViews`, `FootageViews`, `PlanViews`, `TaskFeed`

**Kind guesses** (J5; the first row that matches wins; "a b" means the words in a row):

| # | Words | Kind |
|---|---|---|
| 1 | `tracklist`, `trackbytrack`, `track by track`, `titre par titre` | Track by track |
| 2 | `howto`, `how to`, `tuto`, `tutorial`, `lesson`, `lecon`, `apprendre`, `cours` | How to play the riff |
| 3 | `stripped`, `acoustic`, `acoustique`, `unplugged`, `depouille` | Stripped version |
| 4 | `bass`, `basse`, `bassplaythrough` | Bass playthrough |
| 5 | `playthrough`, `pt`, `guitar`, `guitare`, `gtr` | Guitar playthrough |
| 6 | `vocal`, `vocals`, `vox`, `voix`, `chant`, `scream` | Vocal take, clean and scream |
| 7 | `perf`, `performance`, `live` | Performance |
| 8 | `lyric`, `lyrics`, `paroles` | Lyric clip |
| 9 | `story`, `histoire`, `facecam`, `talk`, `interview` | Story of the song |
| 10 | `teaser` | Teaser |
| 11 | `countdown`, `decompte` | Countdown |
| 12 | `outnow`, `out now`, `dispo`, `disponible` | Out now |
| 13 | `presave`, `pre save`, `presauvegarde` | Pre-save call |
| 14 | `broll`, `b roll`, `mood`, `ambiance`, `cinematic` | Mood clip |
| 15 | `blooper`, `bloopers`, `outtake`, `outtakes`, `fail`, `betisier` | Blooper |
| 16 | `bts`, `behind`, `coulisses`, `backstage`, `studio`, `session` | Behind the scenes in the studio |
| 17 | `tone`, `neural`, `preset`, `ampsim` | Tone clip (Neural DSP) |
| 18 | `layers`, `layer`, `breakdown`, `couches` | The track, layer by layer |
| 19 | `gear`, `setup`, `matos`, `pedalboard` | Setup and gear |

Rows 4 before 5 so that "bass playthrough" is not a guitar playthrough; rows 1–3 first because their words also appear with an instrument ("how to play the guitar riff"). `canvas` matches nothing on purpose: the Canvas loop is not a post.

## Kinds of video

Any one available source makes a kind available (V7). **By hand** kinds are never chosen by the plan. Keys are stored and used as catalogue keys (`postKinds.<key>.name`, `.how` and `.plural` in `src/contract/catalogues/<lang>/postKinds.json`): never renamed.

| # | Key | Name | Sources | Length |
|---|---|---|---|---|
| 1 | `cover_reveal` | Cover reveal | art | 7–12 s |
| 2 | `teaser_snippet` | Teaser | video shoot | 10–15 s |
| 3 | `presave_push` | Pre-save call | video shoot | 10–20 s |
| 4 | `countdown` | Countdown | video shoot | 7–15 s |
| 5 | `song_story` | Story of the song | video shoot, post-release shoot | 20–45 s |
| 6 | `studio_bts` | Behind the scenes in the studio | studio | 10–30 s |
| 7 | `layer_breakdown` | The track, layer by layer | screen | 20–40 s |
| 8 | `guitar_playthrough` | Guitar playthrough | video shoot, post-release shoot | 20–45 s |
| 9 | `bass_playthrough` | Bass playthrough | video shoot, post-release shoot | 20–45 s |
| 10 | `vocal_take` | Vocal take, clean and scream | video shoot, studio | 10–30 s |
| 11 | `tone_clip` | Tone clip (Neural DSP) | screen | 15–30 s |
| 12 | `gear_setup` | Setup and gear | photo | 7–15 s |
| 13 | `audio_snippet` | Audio snippet | photo, art | 15–30 s |
| 14 | `mood_broll` | Mood clip | video shoot | 7–15 s |
| 15 | `lyric_clip` | Lyric clip | video shoot | 10–20 s |
| 16 | `out_now` | Out now | video shoot | 10–20 s |
| 17 | `tracklist_montage` | Track by track | video shoot | 20–40 s |
| 18 | `performance` | Performance | video shoot, post-release shoot | 20–45 s |
| 19 | `stripped_version` | Stripped version | post-release shoot | 30–60 s |
| 20 | `how_to_play` | How to play the riff | post-release shoot | 30–60 s |
| 21 | `blooper` | Blooper | studio | 7–20 s |
| 22 | `reaction_stitch` | Reply, duet or stitch (by hand) | the day | 15–45 s |
| 23 | `milestone` | Milestone (by hand) | the day | 7–15 s |

The posting steps' kinds: Cover revealed → Cover reveal, Tracklist revealed → Track by track, Snippet posted → Teaser, Clip or live video posted → Performance.

Kind lists per phase (the order is the walk, V7):

| Phase | Ordered list |
|---|---|
| Before release (`pre`) | Behind the scenes, Story of the song, Mood clip, Vocal take, Pre-save call, Guitar playthrough, Audio snippet, Teaser |
| Just out, D..D+28 (`fresh`) | Guitar playthrough, Lyric clip, Layer by layer, Vocal take, Performance, Bass playthrough, Behind the scenes, How to play the riff, Stripped version, Blooper |
| Out for a while, D+29..D+84 (`settling`) | Performance, How to play the riff, Stripped version, Guitar playthrough, Lyric clip, Tone clip, Story of the song, Bass playthrough, Blooper, Layer by layer |
| Catalogue (`catalogue`) | Audio snippet, Setup and gear, Tone clip, Guitar playthrough, How to play the riff, Performance, Blooper, Mood clip, Layer by layer |

Every list holds a kind whose source is always available, so a list is never empty after filtering. Louis's older rotation (behind the scenes, audio snippet, setup and gear, blooper) runs through the lists, and any post can be switched to any kind.

## Publishing on screen

The page **Publishing** (⌘4, `#/publishing`) reads `show-publishing` and `list-songs` (for the ink); the code is `PublishingPage`, `components/publishing/*` and the pure modules in `src/renderer/vue/publishing/`, each tested.

- The **lede** says the rhythm and the platforms ("One video every 2 days, first on Instagram Reels, then TikTok and YouTube Shorts.") and the rotation ("Darkest Memories is in rotation; Life’s So Fucked Up joins on Fri 9 Jul.", "… joins the rotation on …", "No song is in rotation yet.", or "now" once a song has stopped).
- **Posts** follow What's next: the missed posts of the last 14 days are one folded muted line ("7 missed in the last 14 days." with Show), then the late posting steps, unfolded, then the today rule, This week and Next week each closed by a Friday rule ("Nothing planned." when empty), and the later weeks folded behind "Show 22 more, until Thu 26 Aug". A release day in range is its release's inverse row ("Out. Friday 30 July 2027, Life’s So Fucked Up") holding that day's posts, each labelled by its moment. A post row gives its title or kind name; the inked song, ", for" its release (release-week and posting-step posts), then "Day before." / "Day after.", "Step Cover revealed.", "Moved from Sat 3 Jul." or "No longer in the plan.", or its notes; the planned footage ("From the video shoot, Fri 13 Aug."); at the right its day and "today", "in 8 days", "Missed" (muted, never red), "Published Fri 9 Jul" or, for a late posting step only, "6 days late" in red. Missed, done and skipped posts are muted; skipped ones are struck through.
- A row's menu (and right-click) offers Edit post…, Mark as in progress, Skip post or Reopen post, Move to another day…, Back to the plan (a record of a generated post that is open), Open song, and Delete post… (added or out-of-plan posts, confirmed, with Undo). A posting step offers Open in the plan, Mark as in progress, Skip or Reopen step and Open song: its title, notes and day stay on the step. Every action is one command and its toast offers Undo as one command too (`publishing/undo.ts`).
- **Edit post** says where the post comes from ("Sat 3 Jul 2027, from the plan.", "…, with Life’s So Fucked Up’s release week.", "…, moved from …", "…, added by you.", "…, no longer in the plan."), with Move…; the kind list groups the kinds usual for the song's phase, the other kinds, then the by-hand kinds, and shows how to film the chosen one; the song, an optional title ("Leave it empty to use “How to play the riff”.") and notes; "Every post: 9 checks" folded; Back to the plan when it applies. **Add a post** (`n`) asks for the day (today), an optional song, the kind (Reply, duet or stitch) and a title and notes. **Move** asks for the new day.
- **In rotation** lists the songs in rotation ("Catalogue, since Mon 7 Jun. Next: today, Guitar playthrough."), the waiting ones ("Joins Fri 9 Jul with its cover reveal.", songs joining with one release folded into "4 songs of Untitled EP join on Fri 20 Aug."), the stopped ones coming back, and the songs out in the last 84 days that are not in rotation ("Out Fri 18 Jun, not in rotation." with Promote now: display only, the plan is unchanged until Louis promotes the song); the other stopped songs are folded under "1 stopped" with Promote again. A song's menu: Stop promoting (today, no confirmation, Undo), Stop promoting on… (a day ahead; the row then says "until Fri 20 Aug" and offers Keep it in rotation), Promote now, Open song. **Promote a song…** picks a song not in rotation and not shelved and the day it starts.
- **Shoots** lists the open shot lists and shoots due by the horizon, or late, with their shared-session and songs-to-film notes (H2, H3); ticking one ticks the step. **Every post** unfolds E1–E9 below.
- The **song page** shows the fact **Promotion** after the releases ("In rotation since Mon 7 Jun. Next post today: Guitar playthrough.", "Joins on …", "Stopped on …", "Not promoted.") with its action, and the song's next 3 posts. The title menu has the same action.

## Constants

Horizon 56 days (as What's next); missed posts shown for 14 days; quiet days D−2..D+2; at most 3 release-week posts a day; weights 2, 3, 2, 1; fresh until D+28, settling until D+84; the last 2 kinds of a song avoided; planned footage counts 7 days after its shoot; campaign fallback D−21; promotion marks and posts within a year of today; recently out means within 84 days; a clip marked used up to 3650 days back; at most 12 clips per post; folder import 3 levels, 2 000 entries, 300 probes. — `PublishingConstants`

## Every post

Advice shown with each post, never enforced.

| ID | Advice |
|---|---|
| E1 | Edit once, export a clean 9:16 file (1080 × 1920) and upload that file to each app. Never repost a file downloaded from Instagram or TikTok: watermarked videos are shown less. |
| E2 | Post on {first} first, then on {others} the same day, each with its own caption (one platform: "Post it on {first}, with its own caption."). |
| E3 | Before release, use original audio and name it "injust – title (out date)" on Instagram. Once the official sound is live, pick it in each app's audio picker. |
| E4 | Put the hook in the first 2 seconds. Burn in captions for every spoken word and the lyrics of sung hooks, in the centre, clear of the buttons. |
| E5 | 7 to 30 seconds; never more than 60. |
| E6 | Caption: the song title and "link in bio". At most 5 hashtags on Instagram, 3 to 5 niche tags on TikTok, 2 or 3 on YouTube. |
| E7 | Stay 30 minutes to answer every comment, and pin your own first comment with a question. |
| E8 | Pin three posts: the latest announcement, its best clip and the best catalogue clip. On YouTube, set the song's Art Track as each Short's related video. When Instagram offers Trial Reels, post catalogue clips as Trial Reels first. |
| E9 | Release day: morning, midday and evening, at least three hours apart. After four weeks, read "most active times" in Instagram's insights and post then. |
