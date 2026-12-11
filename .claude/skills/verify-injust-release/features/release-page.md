# Release page: overview and files

One release as a record sleeve: back cover with the tracklist, the artwork, the facts, the checks, the next steps and the notes, and a Files tab. The Plan and Sheet tabs have their own files.

## Sub-features

- `release-header` title, lede (`EP of 5 songs, out Friday 17 September 2027, in 78 days. 2 steps are late.`, `Single from <parent>.`, `No release date yet.`), `Change release date`, `More actions`.
- `release-tabs` `Overview`, `Plan` (with `N late`), `Files`, `Sheet` (with `N to fill`).
- `sleeve-back` the back cover: numbered tracklist (`Tracklist`), per-track line (`Ideation, needed Fri 9 Jul`, `Final master 2.`, `No final master linked`, `Final master missing`, `Single, <day>.`, durations or `–:––`), `Total time`, the phonogram line, the UPC box (`UPC not assigned yet`), the legend `Titles darken as songs get finished.`
- `sleeve-front` the artwork: `No artwork yet. Link a 3000 × 3000 px image.` with `Link the artwork`; with a cover, the image and its size check (`Ready for DistroKid.`, `must be square`, `asks for at least 3000 × 3000`); `The artwork moved...` with `Locate…`; an unsupported file with `Open in default app`.
- `add-songs` the `Add songs` combobox `Add songs to <release>`: `In progress`, `Ideas`, `Finished` groups, `Add "<title>" as a new song`, toast `Added <song> to <release>.`
- `track-actions` each track's menu: `Open song`, `Mark as single…`, `Open the single`, `Remove from <release>` (toast `Removed ... ` with Undo); play button `Play the final master of <song>`; Alt+Up and Alt+Down reorder; drag to reorder.
- `mark-single` `Mark a track as single` menu then the dialog `Release <song> as a single`: lead single slot hint, date, `The single gets its own release plan of N steps.`, `Mark as single`; toast `<song> is now a single, out <day>.`, `Open the single`.
- `attach-single` on a standalone single: `Attach to an EP or album…` dialog `Attach <single> to an EP or album` (`Attach`); `Detach from <parent>` with its confirmation; the parent lists `Singles` in its facts.
- `release-facts` the `Facts` block: Type (with the `fits a single / an EP / an album` check), Release, Singles, From, Masters (`1 of 5 final`), UPC, Folder (`Show folder in Finder`), Artwork.
- `release-checks` the `Checks` list (`Releases usually come out on a Friday...`, `With 5 tracks and N min, streaming platforms will treat this as ...`, `... has no duration yet`, `The lead single "<single>" comes out only N days before`, upload too late, pitch window closed, final master missing) each with an action (`Use <Friday>`, `Change type…`, `Open the tracklist`, `Skip the pitch step`...).
- `next-on-plan` `Next on the plan` with the next steps (tickable) and `Open the plan`.
- `release-notes` the `Notes` textarea, saved as you type (`Saved`).
- `release-results` `Results` of imported stats on a released release (see Stats).
- `release-files` the Files tab: `Link files` (also `Find files` menu: `Find files in <root>`), groups `Folder`, `Artwork`, `Visuals`, `Notes`, `Other`, `On plan steps`; each file row's menu (see Files and player); the drop text `Drop files anywhere on this page to link them to <title>.`
- `release-more` the title-strip menu: `Edit release…`, `Change type…`, `Edit genres…`, `Attach to an EP or album…` or `Detach from <parent>`, `Restore template steps`, `Show folder in Finder`, `Delete release…`.
- `catch-up` the banner `N steps are overdue. If this release was already under way when you added it, close them in one go.` with `Mark them done…` and `Skip them…` (confirmations `Mark N overdue steps as done?`).

## How to get to it (user POV)

- Sidebar `Coming out` entry, a sleeve on Releases, a link from What's next or a post row, a song's `On <release>` link, or `#/releases/<id>`.
- Tabs: click, or ⌘⌥1 to ⌘⌥4; `?tab=plan|files|sheet`.
- `Mark as single…` also from a tracklist row's menu or right-click; `Add songs` also from the key `n`.
- Link files: the Files tab, File › Link Files… (⌘L), dropping files on the page.

## Driving it with Playwright

Preconditions: `seedDemo` for a release with five songs and a single; the tour opens `#/releases/<ep>` and `#/releases/<single>`.

- **Tabs.** `getByRole('tablist')` › `tab` named `Overview`, `/^Plan/`, `Files`, `/^Sheet/`.
- **Parts.** headings `Next on the plan`, `Checks`, `Notes`; `getByRole('list', { name: 'Tracklist' })`; buttons `Add songs`, `Mark a track as single`, `Link the artwork`.
- **Menus.** `#strip-actions` › `More actions`; items by name above.
- **Single.** `Mark a track as single` › menu item with the song title › dialog `Release She Needs Help as a single`.
- **Catch-up.** on the seeded single: buttons `Mark them done…` and `Skip them…`.
- **Stored result.** `SELECT release_id, song_id, position FROM tracks`, `SELECT status FROM plan_steps`.

## Gotchas

- `Add songs` opens a combobox, close it with two Esc presses.
- A single is a release of its own with its own plan; marking one creates a plan (or not, when the date has passed).
- Artwork checks depend on the linked image's real pixels; use `MediaFixtures` for a 3000 × 3000 JPEG.
- The Overview tab hides `Results` until stats cover the release.
