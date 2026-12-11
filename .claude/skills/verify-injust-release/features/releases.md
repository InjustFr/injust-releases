# Releases: the shelf and release-level commands

The Releases page is the discography: albums and EPs and singles as sleeves, with countdowns. Creating, dating, retyping, editing and deleting a release start here or from the release page.

## Sub-features

- `shelf` the `Albums and EPs` and `Singles` regions of sleeve links (`EP, Fri 17 Sep 2027`, `in 78 days`, `N late`, `From <parent>`, `Out since Mar 2023`), the lede (`1 coming, 1 out.`), the legend `Sleeve sizes follow the record formats`, the `Today` mark.
- `shelf-empty` `Your discography starts here. Add the EP you're making, or the singles already out.`
- `new-release` the `New release` dialog: `Title`, type cards (`Single`, `EP`, `Album` with their size rules), `Release date` picker with `No date`, the Friday hint (`That's a Wednesday... Use Fri 16 Oct`), the past-date note, `Create release`; toast `Created <title>.`
- `release-date` `Set release date` / `Change release date`: picker, `Remove the date` (with the `Remove the release date?` confirmation), `Move the singles too`; toast `Release date set to ... The plan has N steps.` or `Release date moved to ... The plan moved with it.`
- `edit-release` `Edit release…`: `Title`, `UPC` (12 or 13 digits), `Notes`; toast `Saved <title>.`
- `change-type` `Change type…`: the consequence text and `Change type`; toast `Type changed to <type>.`
- `delete-release` `Delete release…`, alert `Delete <title>?` with `Delete release` (Cancel focused); toast `Deleted <title>.`; for a single `Delete the single <title>?`.
- `release-day` the dialog `<title> is out.` on What's next on the release day: song count and total time, the sleeve, `Next on the plan: ...`, `Continue`; shown once.
- `distrokid-warning` the notice `<title> is already uploaded to DistroKid. Change the date there too...` shown with the date, type and tracklist commands when the release is already uploaded.
- `sidebar-coming-out` the same releases in the sidebar (see App shell).

## How to get to it (user POV)

- New release: sidebar `New release` or `+`, the Releases page `New release` button, File › New Release…, ⇧⌘N, What's next empty state.
- Releases page: sidebar `Releases`, ⌘2, View › Releases, `#/releases`; a sleeve opens `#/releases/<id>`.
- Set or change the date: the release page title strip `Change release date`, its `More actions`, the row menu or right-click on a sleeve, What's next `Set release date`, and the warning action `Use <Friday>`.
- Edit release, Change type, Delete: the release page `More actions`, a sleeve's right-click menu, the UPC box on the sleeve (opens Edit release).

## Driving it with Playwright

Preconditions: an empty sandbox for create; any release for the rest.

- **Create.** sidebar button `New release`, dialog `New release`: fill `Title`, click radio `EP`, `No date`, `Next month` twice, the day button `18 December 2026`, `Create release`; heading `Untitled EP`, lede `EP of 0 songs, out Friday 18 December 2026, in 71 days. 2 steps are late.`
- **Shelf.** `getByRole('region', { name: 'Albums and EPs' })` contains `getByRole('link', { name: /Untitled EP/ })`.
- **Dialogs.** from the release page, `#strip-actions` › `More actions` › `Edit release…`, `Change type…`, `Delete release…`; `Change release date` is a button in the strip.
- **Release day.** with the clock on a release's date, reload: `getByRole('dialog', { name: '<title> is out.' })`, `Continue`; `celebratedAt` is stored.
- **Stored result.** `SELECT title, type, release_on FROM releases`; plan rows in `plan_steps`.

## Gotchas

- The date picker is not a native date input: click the day by its full name; the number of `Next month` clicks depends on the clock.
- A date in the past enters the release as already out, with no plan.
- Weeks end on Friday and releases usually come out on a Friday; other days show the hint.
- Deleting a release never touches files; `Delete release…` is also in the native right-click menu.
