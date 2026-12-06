# Series

> A **series** is a recurring format of videos ("1 Hour / 1 Inspiration"): its rules are written once, on the series, and its **episodes** are posts of the publishing plan ([publishing.md](publishing.md)). There are two levels only, series and episode. The rhythm (V3) feeds one series, **Performance** by default, so the daily videos are episodes too, and the other series take their days from it.

## The series

- **Y1** **Fields**: a **name** (1–40 characters, trimmed, unique ignoring case, `series.name_taken`; the editor advises 2 to 4 words), a **premise** (optional, one line, at most 160), **rules** (optional, at most 2000: the constraint, the structure, the length), a **kind of video** (optional, any kind of the table, by-hand kinds included), a **cadence** (Y4) and a **state** (Y2). There is no artwork, hashtag, assignee, approval or budget. Louis edits every field at any time; Y4 says what a change of cadence keeps. — `Series`, `SeriesNameTaken`, `InvalidSeries`, `CreateSeriesHandler`, `EditSeriesHandler`
- **Y2** **States** are **pilot**, **active**, **paused** and **ended**; only a pilot or active series with a cadence generates slots (Y5).
  - A new series starts as a pilot (the default) or active ("Skip the pilot"), always with a cadence; only the Undo of a delete (Y3) creates a paused or ended one, with its N and no cadence.
  - Pilot → active: **Keep it** (Y6). Pilot or active → paused: **Pause**. Pilot, active or paused → ended: **End…**, confirmed. Pause and End close the cadence on today (Y4): today's slot stays, the later ones are no longer generated.
  - Paused or ended → **Resume…** (**Start again…** for an ended series) asks the next episode's day and N, and goes back to pilot while the pilot is not made (Y6), otherwise to active.
  - The menus offer only these moves, but any state may follow any other (an Undo is the move back): going to pilot or active needs a cadence, the current one or a new first day (`series.no_cadence`). The rhythm series (Y8) is always active.
  - A pilot's cadence that closes ends at the last pilot slot generated at most (Y6), so no slot appears after the pilot.
  - An ended series is folded in the list and left out of the post editor's list; its episodes keep their numbers.
  — `SeriesState`, `Series::changeState()`, `SetSeriesStateHandler`, `SeriesWithoutCadence`
- **Y3** **Delete** is allowed only for a series that no stored post and no picked clip (J5) names and that the rhythm does not feed (`series.has_episodes`, `series.feeds_rhythm`): a series with a history is ended, never deleted. Deleting one drops its generated episodes, which were never stored. Its Undo creates it again with its fields, state and current cadence (a new id; its earlier cadences are not kept). — `DeleteSeriesHandler`, `SeriesHasEpisodes`, `SeriesFeedsRhythm`, FK `posts.series_id`, FK `preferences.rhythm_series_id`

## Cadence and slots

- **Y4** **Cadence**: a **first day** and **every N days**, N from 1 to 28 (7 is weekly on the first day's weekday, 14 fortnightly). The slot days are the first day + k × N. A first day is today to a year ahead (`series.day_out_of_range`, `series.cadence_out_of_range`).
  - **A change is dated**, like the rhythm (A5): a new N or first day keeps the current cadence until the day before the new first day, which is after today, and the new cadence starts on it. Pause and End close the current cadence on today.
  - The closed cadences are stored with the series (`cadence_before`: each its first day, N and last day; one that holds no slot is dropped), so past slots, missed episodes and the rotation's history never move.
  - **Picking up where it left off**: a new cadence with the same N whose first day is on the grid of the last closed cadence and no later than that cadence's next slot rejoins it (the closed cadence is removed and the current one starts on its first day). This is the only way a first day before tomorrow is accepted, and it makes every Undo exact: Pause then Resume on the next slot leaves no trace.
  — `SeriesCadence`, `SeriesPeriod`, `Series::reschedule()`, `SeriesDayOutOfRange`, `SeriesCadenceOutOfRange`
- **Y5** **Episode slots**: a series that generates slots (Y2) gets one post on each slot day of its closed and current cadences, origin **episode**, key `e:<series id>:<slot day>` (V9).
  - It **takes the place of the rhythm post** exactly like a posting step (V5): the rhythm day within the rhythm from its day (with a video every day, that day), or the next rhythm day without a published or skipped video, and the open rhythm video already there is pushed later. A day keeps one rhythm-level video.
  - Release-week posts come on top of it (V4): an episode on a release day takes that day's rhythm post like on any day.
  - Two episodes, or an episode and a posting step, on the same day are both planned: the first (posting steps, then episodes by their series' creation, then id) takes the rhythm slot, the others are extra videos that day. The plan never moves an episode; Louis moves one (V8).
  - Episode records behave as rhythm records (V8): marking stores the record on its slot day, Move makes it moved and its slot is not planned again (it keeps the rhythm slot it took, so moving or swapping an episode never adds a video), and a slot that the cadence no longer has leaves an open record "No longer in the plan" and a closed one where it is.
  — `Series::slots()`, `RhythmGrid.absorbed`, `PublishingPlanner`, `PostKey.episode()`
- **Y6** **Pilot**: a pilot series generates slots, all its cadences counted in order, until **3** of them are not skipped (skipping one adds the next). From the day of the third, the series asks for a decision, on the Series tab and on What's next: **Keep it…** asks the next episode's day (by default the cadence's first slot after today) and closes the pilot cadence on the third pilot slot (Y4), so no missed episode appears between them and a decision before the next slot rejoins it; **Edit…** changes the series first; **End…** stops it. Until Louis decides, nothing more is generated. — `Series::slots()`, `PILOT_EPISODES`, `SeriesViews`

## Episodes

- **Y7** **Membership**: a post's series is
  - for an episode slot, its series, which never changes (`post.episode_series_fixed`);
  - for a stored record, the series stored on it (`posts.series_id`; none when empty);
  - for a generated rhythm or release-week post, the series the rhythm feeds (Y8), or none;
  - for a generated posting step, none.
  A record takes the series its post has when it is first stored (V8), so a later change of the rhythm series never moves the history. Louis puts any post except an episode slot (added posts and posting steps included) into a series or none from the post editor (one `edit-post`); **Add an episode…** is Add a post with its series set (`add-post`). Back to the plan deletes the record, and the post's series is its default again. — `Post::inSeries()`, `PublishingPlanner`, `EditPostHandler`, `AddPostHandler`, `EpisodeSeriesFixed`
- **Y8** **The rhythm series**: the rhythm (V3) feeds at most one series (**Performance** once migration 13 has run). Its cadence is the rhythm's, so it has no cadence of its own and no pilot, it is always active, its posts get their songs from the rotation (V6) because they are rhythm and release-week posts, and it cannot be paused, ended or deleted (`series.feeds_rhythm`). **The rhythm feeds…** picks another series that is not ended (`series.ended`), or none: the chosen series becomes active, remembers the state it had (`state_before_rhythm`) and closes its own cadence on today (Y4), kept even when it has not started yet; the series that loses the rhythm is paused, unless it was a pilot or active series whose own cadence was closed today, which it then rejoins in the state it had (so the Undo, picking the earlier series back, is exact, and a pilot still ends at its third episode). Generated rhythm and release-week posts, missed ones included, belong to the series the rhythm feeds now; stored records keep theirs. — `Preferences::feedRhythm()`, `Series::feedFromRhythm()`, `Series::loseRhythm()`, `ChooseRhythmSeriesHandler`, `SeriesFeedsRhythm`, `SeriesEnded`
- **Y9** **Songs**: an episode never takes a song from the rotation (V6), even when songs are in rotation, and the rotation never counts it: it has no song unless Louis gives it one in Edit post, and then it counts as that song's post. A post needs a song, a title or a series (`post.empty`), so a stored episode keeps both empty until Louis fills one. Migration 14 drops the former Features songs switch (`series.features_songs`). — `PublishingPlanner`, `Post`, `EmptyPost`
- **Y10** **Kind**: a generated rhythm, release-week or episode post shows its series' kind when it has one (otherwise none, V7), and its record stores it when first stored (V8). A posting step keeps its step's kind. — `PublishingPlanner`
- **Y11** **Numbers are computed**, never typed: the posts of a series that are not skipped, in plan order (day, then V12), are #1, #2…, from the first day of the plan, past ones included; a skipped post has no number. Moving, skipping, reopening, adding, deleting or assigning a post renumbers the ones after it. — `Episodes`, `PublishingPlan::episodeOf()`
- **Y12** **Ready ahead**: a series' episodes ready ahead are its open posts from today on that are shot or cut (V14). The aim is **3** (warned, never enforced): below it, the series row says "1 ready of 3."; an upcoming episode not shot yet says so on its row ("Next: Tue 8 Dec, #4, not shot yet."). Shoots batch the episodes of every series like any video (V14); a song-less episode without a title is listed under its series' name in the next shoot ("3 × 1 Hour / 1 Inspiration"). — `SeriesViews`, `ShootBatch`

## Series on screen

Publishing gets a fourth tab, **Series** (`?tab=series`, ⌘⌥4; Plan, Footage and Stats keep ⌘⌥1–3). It reads `show-series`; the code is `SeriesTab`, `components/series/*` and the pure module `src/renderer/vue/series/`, each tested.

- A Literata lede says what the rhythm feeds: "Your rhythm, a video every day, feeds Performance." (or "…feeds no series.") with **Change…**, a list of the series that are not ended and "No series" (`choose-rhythm-series`, toast with Undo).
- **The list**: the rhythm series first, then the pilot and active series by next slot, then the paused ones by name, then "2 ended" folded. A row gives the name, the premise (muted), the state ("Pilot, 2 of 3", "Active", "Paused", "Ended"), the cadence ("Every Tuesday from Tue 8 Dec.", "Every 3 days from Fri 11 Dec.", "Fed by your rhythm."), the next slot ("Next: Tue 8 Dec, #4, not shot yet."), "41 published." and the ready-ahead count ("2 ready of 3.", ink, never red). A pilot waiting for a decision says "The pilot is out: keep it or end it." with Keep it…, Edit… and End….
- A row's menu (and right-click): Edit…, Add an episode…, Show episodes, Keep it… (pilot), Pause or Resume…, End… or Start again…, Feed the rhythm with it, Delete… (only when Y3 allows). Each is one command, with its toast and a one-command Undo (`series/undo.ts`); End and Delete are confirmed.
- **New series…** (the tab's header button, `n` on the tab) and **Edit series** ask the name, the premise, the rules, the kind ("None"), the cadence ("Every [7] days from [Tue 8 Dec]", read back as "Every Tuesday"), and, for a new series, "Start with a pilot of 3 episodes" (ticked). The rhythm series shows "Fed by your rhythm: a video every day." in place of the cadence.
- **Show episodes** lists the series' posts as Publishing's post rows: the upcoming ones to the horizon, then the past ones newest first, ten unfolded.
- Every **post row** (Publishing, Show episodes, What's next, the song's next posts) of a post in a series ends its song line with the series tag "Performance · #41" (muted; no number when skipped). A post with no title, kind or song shows its series' name as its title.
- **Edit post** has a Series list ("No series", then the series that are not ended, plus the post's own); an episode slot shows "An episode of 1 Hour / 1 Inspiration, from its cadence." instead. **Add a post** has the same list, "No series" by default, set when it is opened by Add an episode….
- **What's next** shows a pilot waiting for a decision as one line under its lede ("The pilot of 1 Hour / 1 Inspiration is out: keep it or end it.") with Open (`#/publishing?tab=series#series-<id>`).

## Elsewhere

- **Tasks** (T2): episodes are posts and go out as posts, with their key. A post's title falls back to its series' name before "Video", and the notes of a post in a series start with "Performance, #41." — `TaskFeed`
- **Stats**: an episode matches a row like any post (N7: by day, and by song only when the caption names one); a release's social figures count the episodes of its songs like its rhythm posts (N10).
- **Data**: the `series` table is exported and restored (B7); `preferences.rhythm_series_id` goes with the preferences.

## Constants

Pilot of 3 episodes; 3 ready ahead; N from 1 to 28 days; a first day up to 365 days ahead; name 40, premise 160 and rules 2000 characters. — `SeriesConstants`

## Not in this feature

- Results grouped by series (the series' posts' figures and medians, like N12 by kind).
- Artwork, hashtags or caption templates per series; series in the Super Productivity tags.
