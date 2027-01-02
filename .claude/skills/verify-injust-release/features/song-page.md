# Song page: stages, facts, files, notes, promotion

One song: its 13 production stages, its facts, the files linked to it, its release info and credits, its promotion and footage, and notes.

## Sub-features

- `song-status` the line under the title (`Composition, stage 2 of 13, 7%.`, `Finished, final master 2.`, `Finished, no final master yet.`, `Shelved.`) and `Needed <day> for <release>.`
- `song-opinions` comboboxes `My take` (`No take yet`, `Like`, `Not sure`, `Don’t like`) and `How close it feels` (`Not set`, `Rough`, `Getting there`, `Nearly there`); toast with `Undo`.
- `song-facts` `Tempo`, `Key`, `Tuning`, `Duration`, `ISRC` (`Add tempo`, `Add key`, `Add tuning`, `Add duration`, `Not recorded`), `Use <duration> from master N`; each opens `Song details`.
- `song-details` the `Song details` dialog: `Title`, tempo (`Decrease the tempo`, `Increase the tempo`), `Choose a key`, tunings (E standard, Half-step down, Drop D, D standard, Drop C♯, Drop C, B standard, custom), duration `m:ss`, ISRC; toast `Saved <title>.`
- `song-release-info` the `Release info` line and `Edit release info…` (see Release sheet).
- `song-credits` the `Credits` line and `Edit credits…` (see Release sheet).
- `song-releases` `On <release>.` links, `the single <title>`, `Not on a release yet.`, `Add to a release…`.
- `song-promotion` the `Promotion` fact: `In rotation since <day>.`, `Next post <when>: <kind>.`, `Joins on <day> with its cover reveal.`, `Stopped on <day>.`, `Not promoted.`, `Promote…` / `Promote now`, the `Next posts` list.
- `song-footage` the `Footage` fact: `N clips, N ready.`, `No clips yet.`, `Import clips…`, `Open Footage`.
- `stages` the `Stages` list: 13 stages from Ideation to Mastering, each with a checkbox, `Done <day>`, `Now`, `Skipped`, `Needed <day> for <release>`, locked ones (`Lyrics` until the vocal melody is started or done), `N files`.
- `stage-menu` a stage's `More actions`: `Mark as in progress`, `Skip stage`, `Reopen stage`, `Rename`, `Link files…`, `Remove stage…` (alert `Remove <stage>?`, files move to the song; toast with Undo).
- `stage-edit` `Edit stages` / `Done`: `Add a stage` textbox, rename in place, Alt+Up and Alt+Down reorder; toast `Added <stage>.`
- `stage-masters` in `Mastering`: `No master yet`, `N masters, none final`, `Mark master N as final`, `Final master N`, `Final master missing`.
- `song-more` the title strip `More actions`: `Edit details…`, `Make a single…` (only for a song on no single, see Songs), `Link a Logic project…`, `Link a folder…`, `Complete all stages…` (alert `Mark every open stage of <title> as done?`), `Shelve song` / `Unshelve`, `Delete song…`.
- `song-shelve` the banner `Shelved. It's hidden from Songs and What's next.` with `Unshelve`.
- `song-files` the `Files` panel (see Files and player).
- `song-lyrics` the `Lyrics` section (see Release sheet).
- `song-notes` the `Notes` textarea (`What to fix, what to try next.`), saved a moment after you stop typing, on leaving the field and on leaving the page.

## How to get to it (user POV)

- Songs page row, a release tracklist title, What's next studio list or step, a sheet or Stats link, `#/songs/<id>`.
- Key shortcuts on a focused stage: Space done or to do, `p` in progress, `s` skip or reopen, `r` rename, `l` link, Backspace remove, Alt+Up and Alt+Down move.
- Link files: `Link files` in the strip, ⌘L, dropping on the page or a stage.

## Driving it with Playwright

Preconditions: a song from `call(page, 'create-song', { title })` or `seedDemo`; open `#/songs/<id>`.

- **Tick.** `getByRole('list', { name: 'Stages' })` › `listitem` named `Ideation` › checkbox `Ideation`: status line becomes `Composition, stage 2 of 13, 7%.`
- **Rows.** `[data-stage-row]`; its `More actions` button.
- **Lock.** the `Lyrics` checkbox is disabled with `Start the vocal melody first.`
- **Edit stages.** button `Edit stages` → textbox `Add a stage`; `Done`.
- **Facts.** `Add tempo` → dialog `Song details`; `Edit release info…` → `/^Release info:/`; `Edit credits…` → `/^Credits:/`.
- **More.** `#strip-actions` › `More actions` › `Complete all stages…` → alert, button `Complete stages`: page says `Finished, no final master yet.`
- **Stored result.** `SELECT s.title, st.template_key, st.status FROM songs s JOIN stages st ON st.song_id = s.id`.

## Gotchas

- The stored stage key is lower case (`ideation`); the label is `Ideation`.
- `Ideation` appears as a list item and as a checkbox: take the checkbox inside the item.
- `Add to a release…` only shows for a song that is on no release; the seeded songs are all on one.
- Promotion and Footage facts show their actions only for a song that is not shelved.
