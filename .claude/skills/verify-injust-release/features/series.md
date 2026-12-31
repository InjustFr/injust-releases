# Series

A series is a recurring format of videos: its rules are written once and its episodes come on their own days. One series can be fed by Louis's rhythm of daily videos.

## Sub-features

- `series-empty` `No series yet. A series is a recurring format of videos: ...`
- `series-rhythm` `Your rhythm, a video every 2 days, feeds <series>.` with `Change…` opening `The rhythm feeds…` (`Series`, `No series`, `Choose`).
- `series-new` `New series…` (button, key `n`): dialog `New series` with `Name`, `Premise`, `Rules`, the `Videos of an episode` group (`Day of video N`, `Kind of video N`, `Remove` named `Remove video N`, `Add a video`; `Kind of video` alone on the rhythm's series), `Videos per shoot` (1 by default), `Every` N `days`, `From`, `Start with a pilot of N episodes`, `Fed by your rhythm`, `Create series`; toast `<name> created.`
- `series-row` a series: name, rhythm text (`Every Friday from <day>.`, `Fed by your rhythm.`, `Every Tuesday (Studio BTS) and Friday (Performance).` with several videos), state `Pilot, 1 of 3 published`, `Active`, `Paused`, `Ended`, `Next: <day>, #N, not shot yet.`, `N videos per shoot.`, `N published.`, `N ready of N.`, `The pilot is out: keep it or end it.`
- `series-menu` `More actions`: `Edit…`, `Add an episode…`, `Show episodes` / `Hide episodes`, `Keep it…`, `Pause`, `Resume…`, `End…`, `Start again…`, `Feed the rhythm with it`, `Delete…`.
- `series-edit` `Edit <name>`; toast `<name> saved.`
- `series-keep` `Keep <name>`: the pilot is out when its third episode is done, `Next episode` day, `Keep it`; toast `<name> kept: next episode <day>.`
- `series-pause-resume` `Pause` (toast `<name> paused.`), `Resume <name>` with a day (`<name> comes back on <day>.`), `Start <name> again`.
- `series-end` alert `End <name>?` with `End series`; toast `<name> ended.`
- `series-delete` alert `Delete <name>?` (only a series whose episodes are all still blank) with `Delete series`.
- `series-episodes` `Upcoming` and `Past` lists of episodes with `Show N more`; `No episodes in the plan yet.`
- `series-in-posts` a post's series tag `<name> · #N`, the `Series` field of Edit post (episodes included) and Add a post, `Replace with another series…` in a post's menu.
- `series-pilots` What's next lists `Pilots waiting for a decision`.

## How to get to it (user POV)

- Publishing › `Series` tab (⌘⌥4, `?tab=series`); the key `n` on that tab.
- The `Series` field in a post's dialogs; What's next's `Open <name>`.

## Driving it with Playwright

Preconditions: `seedDemo`; one series already exists (the rhythm's `Performance`), fed by the rhythm.

- **Tab.** `#/publishing?tab=series`: buttons `New series…`, `Change…`.
- **Create.** `New series…` → dialog `New series`: fill `Name`, `Premise`, `Rules`, `Videos per shoot`, click `Create series`: text `Riff of the week created.`
- **Two videos a week.** In `New series`, `Add a video` (focus moves to `Day of video 2`), pick a weekday, `Create series`; the videos of one week share `#N` in the plan.
- **Menu.** `[data-series-id]` row › `More actions`: `Edit…`, `Add an episode…`, `Pause`, `Feed the rhythm with it`, `Delete…`.
- **Replace one episode.** `#/publishing?tab=plan`: `[data-post-key="e:<series id>:<day>"]` › `More actions` › `Replace with another series…` → dialog `/^Replace /`, `Replace video`: toast `<day> is now Performance, <song>.`; `Undo` puts it back.
- **Rhythm.** `Change…` → dialog `The rhythm feeds…`.
- **Stored result.** `SELECT * FROM series`; `call(page, 'show-series', {})`.

## Gotchas

- The seeded `Performance` series feeds the rhythm; ending or deleting it is refused or changes the plan.
- Delete is only offered for a series whose episodes are all still blank.
- Episodes appear in Publishing as posts: check the plan after Keep, Pause or Resume.
- A new series with a cadence gets blank episodes from its `From` day, planned on their own days (the blank rhythm video of that day goes; a rhythm video already worked on, e.g. shot, slides to the next slot, and a done or skipped one stays); with `Fed by your rhythm` it takes the rhythm's days.
- Moving an episode to today or later makes its day the series' first day, only for a series with one video; with several, the video moves alone.
- With several videos, a shot video whose week moved (`From` or `Every` changed) keeps its date and counts as the video of its new week only: every other video is planned, also on its old day.
- `Feed the rhythm with it` and `The rhythm feeds…` do not offer a series with several videos.
