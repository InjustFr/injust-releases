# Songs list and adding songs

The Songs page lists every song with its stage and what it is needed for; Louis adds a song with only a title, filters, searches and sorts.

## Sub-features

- `songs-lede` `6 songs: 0 in progress, 6 ideas, 0 finished.`
- `songs-filters` `All N`, `Ideas N`, `In progress N`, `Finished N`, `Shelved N` (`?state=idea|in_progress|finished|shelved`).
- `songs-opinions` under `?state=idea` only: comboboxes `My take` (`Any`, `Like`, `Not sure`, `Don’t like`, `No take yet`; `?take=`) and `How close it feels` (`Any`, `Rough`, `Getting there`, `Nearly there`; `?close=`), the values and the start of the notes on each row, `No idea matches these filters.`; the `Sort by views` combobox (`No sort`, `Instagram`, `TikTok`, `YouTube Shorts`; `?sort=views.<platform>`) and, on a liked idea's row only, `Most viewed video: Instagram 3,400 · YouTube Shorts 1,000` or `Most viewed video: —`
- `songs-review` the `Review ideas` button under `?state=idea` with at least one idea, opening `#/songs/review`: title, `<n> of <total>`, play/pause and the bounce name (or `No bounce is linked to this idea.`, `The app can’t play <file>.`, `Its bounces are no longer where they were.` with `Open in default app` and `Open in Logic Pro`), the groups `My take` and `How close it feels`, `Notes`, `Previous`, `Next`, `Close`; at the end `You have been through all <n> ideas.`; with no idea `There is no idea to review.` and `Back to Ideas`. Keys `n`, `p`, Space, `1`–`6`, Esc (Esc in the notes only leaves the field).
- `songs-search` the `Find a song` searchbox; `/` or ⌘F focuses it; `No song matches "<q>". Check the spelling, or add it as a new song.` with `Add "<q>"`.
- `songs-table` the `Songs` table: `Title`, `Stage`, `Progress`, `On`, `Needed by` (sortable column buttons, `Sort by <column>`), a `New` tag for fresh imports, `<parent>, single` in `On`.
- `songs-row` a row: Enter opens the song, Up and Down move, `/` search; its right-click menu: `Open song`, `Add to a release…`, `Make a single…` (only for a song on no single), `Show song folder in Finder`, `My take: <value>`, `Clear my take`, `How close it feels: <value>`, `Clear how close it feels` (toast with `Undo`), `Shelve song`/`Unshelve song`, `Delete song…`.
- `songs-empty` `Bring in your song folders from Music › Injust, or start with one idea.` and `No song here yet.` for an empty filter.
- `add-song` the `Add song` dialog: `Title`, `Start from a recording` (`Choose a recording…`), `Add to a release` (`No release`), `Add song`; toasts `Added <title>.` or `Added <title> to <release>.`
- `add-to-release` `Add <title> to a release`: `Release` combobox, `Add to release`; `There is no release to add it to yet. Create one first.`
- `make-single` `Make a single from <title>`: `Title` (the song's), `Release date (optional)` with the New release hints, `Make single`; opens the new single with the toast `Created <title>.`
- `delete-song` alert `Delete <title>?` with `Delete song` (removes it from every release, stages and links; no file touched).
- `import-entry` the `Import song folders` button (see Library).

## How to get to it (user POV)

- Sidebar `Songs`, ⌘3, View › Songs, `#/songs`.
- Add song: the page and title-strip `Add song` buttons, File › Add Song, ⌘N, the key `n` on this page, What's next's `Add song`, the combobox `Add "<title>" as a new song` on a release.
- Review ideas: Songs › `Ideas N` › `Review ideas`, or `#/songs/review`.
- Add to a release: the row menu, the song page `Add to a release…`.
- Make a single: the row menu, the song page title strip `More actions` › `Make a single…`.

## Driving it with Playwright

Preconditions: empty sandbox (or `seedDemo` for six songs).

- **Add.** `Songs` link in the `Navigation` landmark, main `Add song`, dialog `Add song`: fill `Title` with `She Needs Help`, click `Add song`; toast `Added She Needs Help.`
- **Find.** `getByRole('searchbox', { name: 'Find a song' })`.fill(`needs`); `getByRole('table', { name: 'Songs' }).locator('[data-song-row]')` has one row; click opens the song.
- **Review.** `Review ideas`; `getByRole('group', { name: 'My take' })` › button `Like`; `Next`; the player is `getByTestId('player')`.
- **Filters.** `getByRole('button', { name: /^Finished/ })` etc.; the URL gets `state=`.
- **Sort.** `getByRole('button', { name: 'Progress', exact: true })`, `'Needed by'`. By views, under `Ideas`: `getByRole('combobox', { name: 'Sort by views' })`; figures need a stats import and its rows matched (`features/stats.md`).
- **Stored result.** `SELECT title FROM songs`; each new song also has 13 `stages` rows.
- **Proven example.** `scripts/songs-stages.verify.ts` (add, find, open, tick Ideation, read the database).

## Gotchas

- `Add song` appears in the title strip, the page and the dialog: scope to `getByRole('main')` or the dialog.
- `Progress` also matches the `In progress` filter: use `exact: true`.
- Titles are limited to 120 characters.
- The `Shelved` filter is empty until a song is shelved from its page or menu.
