# Stats

Figures from the files Louis downloads from Spotify for Artists, Meta Business Suite, TikTok and YouTube Studio. Nothing is fetched or sent unless Instagram, YouTube or TikTok is connected (see the connections below). Rows are matched once to a song or a post, then read per release, song, series and kind of video, and over time.

## Sub-features

- `stats-lede` `Figures from the files you download. Nothing is fetched or sent.`
- `stats-views` inner tabs (`Stats views`) under the import button and coverage: `All platforms` (`Last 28 days`, `By month posted`; only with social videos), `By platform` (social `Overview`, `Progression` by month), `Videos` (`By series`, `By song`, `By kind of video`, `Videos`, engagement line), `Spotify` (`Overview`, `Spotify per day`, `Spotify, songs`), `Files` (`To match`, `Posted, not ticked`, `Files`; the trigger shows `N to match`). A tab with nothing to show is left out, `Files` never; the default is the first shown. Changing tab keeps the scroll position.
- `stats-howto` `Where to download them`: the steps for Spotify, Instagram, TikTok and YouTube.
- `stats-import` `Import stats files…` (Stats tab, File › Import Stats Files…): a native chooser, then the `Import stats files` dialog.
- `stats-import-dialog` per file: format (`Spotify audience timeline`, `Spotify songs table`, `Spotify song timeline`, `Instagram posts`, `TikTok content`, `TikTok overview`, `YouTube table`), `As of`, `Period` (7 days, 28 days, 12 months, All time), `Song` for a song timeline, counts (`44 rows: 44 new, 2 to match, 1 photo or carousel.`), notices (`Already imported on <date>.`, `Read as Western (Windows) text`, `Dates read as day/month.`, `Choose CSV when you download from TikTok.`), `Import N files`; toast `Imported N files: N rows, N to match.` with Undo.
- `stats-coverage` which files cover which source (`Instagram as of <day>`, `No TikTok file yet.`).
- `stats-to-match` `To match`: rows not matched yet, with `Song…`, `Post…`, `Ignore`, `Suggested: <post>.`, `Match again`, `Unmatch`; the section is gone once every row is matched.
- `stats-match-song` `Match to a song` (search, `Suggested`, `Match`); `stats-match-post` `Match to a post` (posts within three days, `Match`); toast `Matched to <target>.`; keys `s`, `o`, `i`.
- `stats-posted-not-ticked` `Posted, not ticked`: videos the files show as posted, with `Mark as published`.
- `stats-all` `All platforms`: `Last 28 days` table (`Videos posted`, `Total views`, `Median views`, `Interactions`, `Engagement`, `Change`; the caption names each platform and its as-of day), the interactions and YouTube Shorts line, then `By month posted` with the `Figure` list (`Total views`, `Interactions`, `Engagement`, `Videos posted`); a month's total and each platform's part on hover and with the arrows, Home, End.
- `stats-overview` `Overview`: per platform, `Last 28 days` against `28 days before` (`Videos posted`, `Median views`, `Engagement`, `Shares per 100 views`); Spotify `Streams` (`N of 28 days in the files`), `Monthly listeners`, `Followers`, `Change`.
- `stats-progression` `Progression`: one month chart per platform, and `Spotify per day` with the `Figure` and `Range` lists, release days dashed; values on hover and with the arrows, Home, End, Page Up and Down.
- `stats-by-series` `By series` (`No series` last) and `stats-by-song` `By song`: `Videos`, `Median views`, `Best video`, `Engagement`, `Last 28 days`, `28 days before`.
- `stats-by-kind` `By kind of video`: the same columns as By series, only when two kinds have videos.
- `stats-videos` `Videos`: sortable column headers, lists `Platform`, `Series`, `Song`, `N of M shown`, `Show more` (the last page moves focus to `N of M shown`). The engagement line comes after it.
- `stats-spotify-songs` `Spotify, songs`: streams and listeners per song (`Counted on two rows of the table, summed.`).
- `stats-files` `Files`: each import with its format, day and rows; row menu `Remove import…` (alert `Remove this import?`, `Remove import`); above the list, the count of ignored rows and photos (`N ignored`, `N photos and carousels`).
- `stats-release-results` `Results` on a released release's Overview (`Spotify, 28 days as of <day>: ...`, `First four weeks: N streams and N new followers.`, platform lines, `No <sources> file covers this release yet.`, `Open Stats`).
- `stats-song-results` `Results` on a song page, `Latest posts`.
- `promotion-review` the `Promotion review: <release>` dialog, twelve weeks after the campaign started: per song `Keep in rotation` or `Stop promoting`, `Tick "<step>"`, figures; opened from the plan step note `Review the songs…`.
- `stats-empty` `No stats imported yet. Download your files from ... then import them here.`

## How to get to it (user POV)

- Publishing › `Stats` tab (⌘⌥3, `?tab=stats`); the tab shows `N to match`.
- A Stats view: its inner tab, or `?tab=stats&view=all|platforms|videos|spotify|files` (default omitted); `#row-<id>` opens `Files` on that row.
- Import: the tab button, File › Import Stats Files…, dropping stats files on the tab (`Preview N stats files`).
- Results: a release's Overview, a song page, the plan step of the promotion review.

## Driving it with Playwright

Preconditions: `writeStatsFiles(sandbox, await plannedVideos(sandbox))` after `seedDemo`, then `openStatsApp(sandbox)` (clock 2027-10-22); `answerDialogs(app, statsPaths(files))`; the tour (test 5) does it.

- **Empty.** `#/publishing?tab=stats`: `No stats imported yet.`, `Where to download them`, no inner tabs.
- **Import.** `Import stats files…` → dialog `Import stats files` → `Import 4 files`: toast `Imported 4 files: 197 rows, 3 to match.`; focus lands on the `To match` heading, in the `Files` tab.
- **Views.** Tablist `Stats views`: click `All platforms`, `By platform`, `Videos`, `Spotify`, `Files`; the URL holds `view=`. Only the Spotify songs file gives `Spotify` and `Files`; only the TikTok file gives `All platforms`, `By platform`, `Videos` and `Files`.
- **All platforms.** Region `Last 28 days, all platforms`; the chart is the group `Total views by month posted, all platforms. …` (focus, arrows, or hover a month), its value in the figure's `aria-live` line (`Oct 2027, Total views: …`); the `Figure` combobox changes it.
- **Figures.** Regions `Overview, Spotify` (Spotify tab), `By series, Instagram`, `By song, TikTok`, `Videos` (Videos tab; the section, `.first()`); charts (month charts on `By platform`, per day on `Spotify`) are groups `Instagram, median views by month. …` and `Streams per day. …` (focus, arrows; the value is in the figure's `aria-live` line: `Tue 7 Sep: not in the files.`).
- **Match.** `[data-stat-row]` with `Song…`, `Post…`, `Ignore`; dialogs `Match to a song`, `Match to a post`.
- **Remove.** `Files` tab: `#stats-files` section row › `More actions` › `Remove import…` → alert `Remove this import?`.
- **Results.** `#/releases/<id>` and `#/songs/<id>` show `Results`; the plan tab shows `Review the songs…`.
- **Stored result.** `stat_imports`, `stat_rows`, `stat_aliases`; the source files' hashes are unchanged (`fingerprint`).

## Gotchas

- The audience fixture skips 5 to 7 September, so the 28 days before hold 25 days.
- Five fixture files are written; one `.xlsx` is deliberately refused (`Choose CSV when you download from TikTok.`) so `Import 4 files` is the button.
- Dates and `as of` days come from the frozen clock.
- A median needs three videos: tiny catalogues show dashes.
- Stats never change a post's status; `Mark as published` on the list is a separate command.

## Instagram connection

- Reach it: Settings › Stats connections (`settings-stats`): steps, **Access token** (Enter or **Connect**), then `stats-connection-status`, **Update token** and **Disconnect** (confirmed). Publishing › Stats, once connected: one **Update now** above the `stats-connection` lines, each with the last good update and the last problem. Files: the line "Instagram, fetched, as of …" with Remove.
- Drive it only against the fake platform: `launch(sandbox, { instagramUrl })` with `tests/support/FakeInstagram.ts` (token `good-token`), as in `tests/e2e/stats-connection.spec.ts`. Never the real Instagram.

## YouTube connection

- Reach it: Settings › Stats connections, under Instagram (`settings-stats-youtube`): steps, **Client ID**, **Client secret**, **Connect** (disabled while one is empty), then `stats-youtube-status` with **Cancel** while waiting for the browser, **Disconnect** (confirmed) once connected, **Connect again** after a refusal. Publishing › Stats: one **Update now** above a `stats-connection` line per connected platform (`1 Short`). Files: `YouTube Shorts, fetched, as of …`.
- Drive it only against the fake platform: `launch(sandbox, { googleUrl })` with `tests/support/FakeGoogle.ts`; the helper records opened addresses in `globalThis.openedUrls`, and the sign-in is answered by fetching its `redirect_uri` with `code` and `state`, as in `tests/e2e/youtube-connection.spec.ts`. Never the real Google.


## TikTok connection

- Reach it: Settings › Stats connections, under YouTube (`settings-stats-tiktok`): steps, **Client key**, **Client secret**, **Connect** (disabled while one is empty), then `stats-tiktok-status` with **Cancel** while waiting for the browser, **Disconnect** (confirmed) once connected, **Connect again** after a refusal. Publishing › Stats: a `stats-connection` line (`1 video`). Files: `TikTok, fetched, as of …`.
- Drive it only against the fake platform: `launch(sandbox, { tiktokUrl })` with `tests/support/FakeTiktok.ts`, the sign-in answered as for YouTube, as in `tests/e2e/tiktok-connection.spec.ts`. Never the real TikTok.
