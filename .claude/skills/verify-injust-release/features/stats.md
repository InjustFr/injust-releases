# Stats

Figures from the files Louis downloads from Spotify for Artists, Meta Business Suite, TikTok and YouTube Studio. Nothing is fetched or sent. Rows are matched once to a song or a post, then read per release, per song and per kind of video.

## Sub-features

- `stats-lede` `Figures from the files you download. Nothing is fetched or sent.`
- `stats-howto` `Where to download them`: the steps for Spotify, Instagram, TikTok and YouTube.
- `stats-import` `Import stats files…` (Stats tab, File › Import Stats Files…): a native chooser, then the `Import stats files` dialog.
- `stats-import-dialog` per file: format (`Spotify audience timeline`, `Spotify songs table`, `Spotify song timeline`, `Instagram posts`, `TikTok content`, `TikTok overview`, `YouTube table`), `As of`, `Period` (7 days, 28 days, 12 months, All time), `Song` for a song timeline, counts (`44 rows: 44 new, 2 to match, 1 photo or carousel.`), notices (`Already imported on <date>.`, `Read as Western (Windows) text`, `Dates read as day/month.`, `Choose CSV when you download from TikTok.`), `Import N files`; toast `Imported N files: N rows, N to match.` with Undo.
- `stats-coverage` which files cover which source (`Instagram as of <day>`, `No TikTok file yet.`).
- `stats-to-match` `To match`: rows not matched yet, with `Song…`, `Post…`, `Ignore`, `Suggested: <post>.`, `Match again`, `Unmatch`; `Every row is matched.`
- `stats-match-song` `Match to a song` (search, `Suggested`, `Match`); `stats-match-post` `Match to a post` (posts within three days, `Match`); toast `Matched to <target>.`; keys `s`, `o`, `i`.
- `stats-posted-not-ticked` `Posted, not ticked`: videos the files show as posted, with `Mark as published`.
- `stats-by-kind` `By kind of video`: medians per kind (`Kind`, `Posts`, `Views`, `Shares`, `Saves`); `A median needs 3 videos.`
- `stats-spotify-songs` `Spotify, songs`: streams and listeners per song (`Counted on two rows of the table, summed.`).
- `stats-files` `Files`: each import with its format, day and rows; row menu `Remove import…` (alert `Remove this import?`, `Remove import`).
- `stats-release-results` `Results` on a released release's Overview (`Spotify, 28 days as of <day>: ...`, `First four weeks: N streams and N new followers.`, platform lines, `No <sources> file covers this release yet.`, `Open Stats`).
- `stats-song-results` `Results` on a song page, `Latest posts`.
- `promotion-review` the `Promotion review: <release>` dialog, twelve weeks after the campaign started: per song `Keep in rotation` or `Stop promoting`, `Tick "<step>"`, figures; opened from the plan step note `Review the songs…`.
- `stats-empty` `No stats imported yet. Download your files from ... then import them here.`

## How to get to it (user POV)

- Publishing › `Stats` tab (⌘⌥3, `?tab=stats`); the tab shows `N to match`.
- Import: the tab button, File › Import Stats Files…, dropping stats files on the tab (`Preview N stats files`).
- Results: a release's Overview, a song page, the plan step of the promotion review.

## Driving it with Playwright

Preconditions: `writeStatsFiles(sandbox, await plannedVideos(sandbox))` after `seedDemo`, then `openStatsApp(sandbox)` (clock 2027-10-22); `answerDialogs(app, statsPaths(files))`; the tour (test 5) does it.

- **Empty.** `#/publishing?tab=stats`: `No stats imported yet.`, `Where to download them`.
- **Import.** `Import stats files…` → dialog `Import stats files` → `Import 4 files`: toast `Imported 4 files: 202 rows, 3 to match.`; focus lands on the `To match` heading.
- **Match.** `[data-stat-row]` with `Song…`, `Post…`, `Ignore`; dialogs `Match to a song`, `Match to a post`.
- **Remove.** `#stats-files` section row › `More actions` › `Remove import…` → alert `Remove this import?`.
- **Results.** `#/releases/<id>` and `#/songs/<id>` show `Results`; the plan tab shows `Review the songs…`.
- **Stored result.** `stat_imports`, `stat_rows`, `stat_aliases`; the source files' hashes are unchanged (`fingerprint`).

## Gotchas

- Five fixture files are written; one `.xlsx` is deliberately refused (`Choose CSV when you download from TikTok.`) so `Import 4 files` is the button.
- Dates and `as of` days come from the frozen clock.
- A median needs three videos: tiny catalogues show dashes.
- Stats never change a post's status; `Mark as published` on the list is a separate command.
