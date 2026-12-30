# Series

> A **series** is a recurring format of videos ("1 Hour / 1 Inspiration"): its rules are written once, on the series, and its **episodes** are posts of the publishing plan ([publishing.md](publishing.md)). There are two levels only, series and episode. The rhythm (V3) feeds one series, **Performance** by default, so the daily videos are episodes too, and the other series take their days from it.

## The series

- **Y1** **Fields**: a **name** (1–40 characters, trimmed, unique ignoring case, `series.name_taken`; the editor advises 2 to 4 words), a **premise** (optional, one line, at most 160), **rules** (optional, at most 2000: the constraint, the structure, the length), a **kind of video** (optional, any kind of the table, by-hand kinds included), **videos per shoot** (1 to 60, a new series 1, `series.shoot_size_out_of_range`; V14), a **cadence** (Y4) and a **state** (Y2). There is no artwork, hashtag, assignee, approval or budget. Louis edits every field at any time; Y4 says what a change of cadence does. — `Series`, `SeriesNameTaken`, `InvalidSeries`, `CreateSeriesHandler`, `EditSeriesHandler`
- **Y2** **States** are **pilot**, **active**, **paused** and **ended**; only a pilot or active series with a cadence generates slots (Y5).
  - A new series starts as a pilot (the default) or active ("Skip the pilot"), always with a cadence; only the Undo of a delete (Y3) creates a paused or ended one, with its N and no first day.
  - Pilot → active: **Keep it** (Y6). Pilot or active → paused: **Pause**. Pilot, active or paused → ended: **End…**, confirmed. Pause and End stop the generation: the blank episodes still to come go with the next fill, the ones Louis worked on stay.
  - Paused or ended → **Resume…** (**Start again…** for an ended series) asks the next episode's day and N, and goes back to pilot while the pilot is not made (Y6), otherwise to active.
  - The menus offer only these moves, but any state may follow any other (an Undo is the move back): going to pilot or active needs a first day, the current one or a new one (`series.no_cadence`). The rhythm series (Y8) is always active.
  - An ended series is folded in the list and left out of the post editor's list; its episodes keep their numbers.
  — `SeriesState`, `Series::changeState()`, `SetSeriesStateHandler`, `SeriesWithoutCadence`
- **Y3** **Delete** is allowed only for a series that no post Louis worked on, no picked clip (J5) and no stored shoot (V14) names and that the rhythm does not feed (`series.has_episodes`, `series.feeds_rhythm`): a series with a history is ended, never deleted. A replaced episode (Y7) is part of the history of the series of its slot. Deleting a series drops its blank episodes. Its Undo creates it again with its fields, state and cadence (a new id). — `DeleteSeriesHandler`, `SeriesHasEpisodes`, `SeriesFeedsRhythm`, FK `posts.series_id`, FK `preferences.rhythm_series_id`, FK `shoots.series_id`

## Cadence and slots

- **Y4** **Cadence**: a **first day** and **every N days**, N from 1 to 28 (7 is weekly on the first day's weekday, 14 fortnightly). The slot days are the first day + k × N; nothing else is stored. A first day is today to a year ahead for a new series (`series.day_out_of_range`, `series.cadence_out_of_range`); an edit or an Undo accepts a day up to a year back.
  - **A change applies to the future**: a new first day or N is the cadence from now on, and the next fill (V2) re-plans the **blank** episodes on its slot days. An episode Louis worked on, or moved (V8), stays where it is, and its slot is not planned again.
  - **Moving an episode** to today or later makes its day the series' first day (V8): the blank episodes after it follow the cadence from that day.
  — `SeriesCadence`, `Series::reschedule()`, `Series::reanchor()`, `SeriesDayOutOfRange`, `SeriesCadenceOutOfRange`
- **Y5** **Episode slots**: a series that generates slots (Y2) has one blank row on each slot day from today to the horizon, origin **episode**, key `e:<series id>:<slot day>` (V9). The episode takes its day: a rhythm video Louis worked on that is still open slides off it (V8), the one case where the fill moves a non-blank row, and one an Undo does not reverse (V2).
  - An episode takes its slot day like any video: the blank rhythm row on that day is removed by the fill (V3), so a day keeps one video of the rhythm level. Release-week posts and posting steps come on top of it (V4, V5).
  - Louis moves an episode like any video (V8); a slot is not planned again when its key already holds an episode row (worked on, moved, or given another series) or its day holds one of the series' episode rows, even one given another series.
  - A **replaced** episode (Y7) is dropped, not postponed: its slot and the day it sits on count as used, even after a move, and the series goes on at its next slot with the same cadence and first day.
  — `PlanFill`, `SeriesCadence::between()`, `PostKey.episode()`
- **Y6** **Pilot**: a pilot series plans slots until **3** of its episodes are not skipped (skipping one adds the next, and so does replacing one, Y7: it no longer counts). It is **out** only when **3 episodes are done** (published): then the series asks for a decision, on the Series tab and on What's next: **Keep it…** asks the next episode's day (by default the cadence's first slot after today) and the series becomes active from there; **Edit…** changes the series first; **End…** stops it. Until Louis decides, nothing more is planned. The row says "Pilot, 1 of 3 published". — `PlanFill`, `PILOT_EPISODES`, `SeriesViews`

## Episodes

- **Y7** **Membership**: a post's series is the one stored on its row (`posts.series_id`; none when empty), which the fill sets on episode slots to their series and on rhythm and release-week rows to the series the rhythm feeds (Y8); a posting step has none until Louis sets one.
  A row takes the series its post has when it is made, so a later change of the rhythm series never moves a row Louis worked on. Louis puts any post (episode slots, added posts and posting steps included) into a series or none from the post editor (one `edit-post`); **Add an episode…** is Add a post with its series set (`add-post`).
  - **Replace with another series…** (`replace-post-series`) changes the series of **one video**: the row keeps its key and its day, and nothing else in the plan moves. The new series is not ended (`series.ended`) and not the current one; the song is the one the rotation (V6) gives for that day, or the one Louis picks, or none; the kind becomes the series' kind (Y10); the title and notes described the old video, so they are cleared. It is offered on open rhythm, release-week, episode and added videos, never on a posting step, a done or skipped video, or one with a picked clip (`post.series_not_replaceable`). The video is then a normal video of the new series (Y11, Y12, Stats, Tasks). Its Undo is one `edit-post`.
  - Any change of series on an open shot or cut video makes it not shot (V14).
  — `Post::edited()`, `PlanFill`, `ReplacePostSeriesHandler`, `EditPostHandler`, `AddPostHandler`, `SeriesNotReplaceable`
- **Y8** **The rhythm series**: the rhythm (V3) feeds at most one series (**Performance** once migration 13 has run). Its cadence is the rhythm's, so it plans no episodes of its own and has no pilot, it is always active, its posts get their songs from the rotation (V6) because they are rhythm and release-week posts, and it cannot be paused, ended or deleted (`series.feeds_rhythm`). **The rhythm feeds…** picks another series that is not ended (`series.ended`), or none: the chosen series becomes active and remembers the state it had (`state_before_rhythm`); the series that loses the rhythm goes back to that state (paused when it had no first day), so the Undo, picking the earlier series back, is exact. Blank rhythm and release-week rows, and the next ones the fill makes, belong to the series the rhythm feeds now; rows Louis worked on keep theirs. — `Preferences::feedRhythm()`, `Series::feedFromRhythm()`, `Series::loseRhythm()`, `ChooseRhythmSeriesHandler`, `SeriesFeedsRhythm`, `SeriesEnded`
- **Y9** **Songs**: an episode never takes a song from the rotation (V6), even when songs are in rotation, and the rotation never counts it: it has no song unless Louis gives it one in Edit post, and then it counts as that song's post. A post needs a song, a title or a series (`post.empty`), so a stored episode keeps both empty until Louis fills one. Migration 14 drops the former Features songs switch (`series.features_songs`). — `PlanFill`, `Post`, `EmptyPost`
- **Y10** **Kind**: a generated rhythm, release-week or episode post shows its series' kind when it has one (otherwise none, V7); the fill puts it on the row. A posting step keeps its step's kind. — `PlanFill`
- **Y11** **Numbers are computed**, never typed: the posts of a series that are not skipped, in plan order (day, then V12), are #1, #2…, from the first row, past ones included; a skipped post has no number. Moving, skipping, reopening, adding, deleting or assigning a post renumbers the ones after it. — `Episodes`, `PublishingPlan::episodeOf()`
- **Y12** **Ready ahead**: a series' episodes ready ahead are its open posts from today on that are shot or cut (V14). The aim is **3** (warned, never enforced): below it, the series row says "1 ready of 3."; an upcoming episode not shot yet says so on its row ("Next: Tue 8 Dec, #4, not shot yet."). Each series has its own next shoot (V14); a song-less episode without a title is listed under its series' name in it ("3 × 1 Hour / 1 Inspiration"). — `SeriesViews`, `ShootBatch`

## Series on screen

Publishing gets a fourth tab, **Series** (`?tab=series`, ⌘⌥4; Plan, Footage and Stats keep ⌘⌥1–3). It reads `show-series`; the code is `SeriesTab`, `components/series/*` and the pure module `src/renderer/vue/series/`, each tested.

- A Literata lede says what the rhythm feeds: "Your rhythm, a video every day, feeds Performance." (or "…feeds no series.") with **Change…**, a list of the series that are not ended and "No series" (`choose-rhythm-series`, toast with Undo).
- **The list**: the rhythm series first, then the pilot and active series by next slot, then the paused ones by name, then "2 ended" folded. A row gives the name, the premise (muted), the state ("Pilot, 2 of 3", "Active", "Paused", "Ended"), the cadence ("Every Tuesday from Tue 8 Dec.", "Every 3 days from Fri 11 Dec.", "Fed by your rhythm."), the next slot ("Next: Tue 8 Dec, #4, not shot yet."), "5 videos per shoot.", "41 published." and the ready-ahead count ("2 ready of 3.", ink, never red). A pilot waiting for a decision says "The pilot is out: keep it or end it." with Keep it…, Edit… and End….
- A row's menu (and right-click): Edit…, Add an episode…, Show episodes, Keep it… (pilot), Pause or Resume…, End… or Start again…, Feed the rhythm with it, Delete… (only when Y3 allows). Each is one command, with its toast and a one-command Undo (`series/undo.ts`); End and Delete are confirmed.
- **New series…** (the tab's header button, `n` on the tab) and **Edit series** ask the name, the premise, the rules, the kind ("None"), the cadence ("Every [7] days from [Tue 8 Dec]", read back as "Every Tuesday"), and, for a new series, "Start with a pilot of 3 episodes" (ticked). The rhythm series shows "Fed by your rhythm: a video every day." in place of the cadence.
- **Show episodes** lists the series' posts as Publishing's post rows: the upcoming ones to the horizon, then the past ones newest first, ten unfolded.
- Every **post row** (Publishing, Show episodes, What's next, the song's next posts) of a post in a series ends its song line with the series tag "Performance · #41" (muted; no number when skipped). A post with no title, kind or song shows its series' name as its title.
- **Edit post** has a Series list ("No series", then the series that are not ended, plus the post's own), for episode slots too. **Add a post** has the same list, "No series" by default, set when it is opened by Add an episode….
- A post row's menu (and right-click) offers **Replace with another series…** (Y7): a dialog with the series (not ended, without the current one; the rhythm's series preselected) and the song ("From the rotation", the default for the rhythm's series; "No song", the default for another one; or any song not shelved). The toast says "Wed 23 Dec is now Performance, Mr Greedy." with Undo.
- **What's next** shows a pilot waiting for a decision as one line under its lede ("The pilot of 1 Hour / 1 Inspiration is out: keep it or end it.") with Open (`#/publishing?tab=series#series-<id>`).

## Elsewhere

- **Tasks** (T2): episodes are posts and go out as posts, with their key. A post's title falls back to its series' name before "Video", and the notes of a post in a series start with "Performance, #41." — `TaskFeed`
- **Stats**: an episode matches a row like any post (N7: by day, and by song only when the caption names one); a release's social figures count the episodes of its songs like its rhythm posts (N10).
- **Data**: the `series` table is exported and restored (B7); `preferences.rhythm_series_id` goes with the preferences.

## Constants

Pilot of 3 episodes; 3 ready ahead; N from 1 to 28 days; a first day up to 365 days ahead; name 40, premise 160 and rules 2000 characters. — `SeriesConstants`

## Not in this feature

- Artwork, hashtags or caption templates per series; series in the Super Productivity tags.
