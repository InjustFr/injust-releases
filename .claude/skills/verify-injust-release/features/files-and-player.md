# Linked files and the player

Louis links the Logic project, demos, mixes, masters, artwork and folders that already sit on disk to a song, a stage, a release or a plan step. Nothing is copied or moved. Linked audio plays in a docked player with A and B comparison.

## Sub-features

- `link-files` `Link files` opens a native file chooser; toast `Linked N files to <target>.`, `<name> was already linked.`, `Linked <name> by its full path: it's outside your library folders...`
- `link-drop` dropping files on a song, a release, a stage or a plan step (`Drop to link N files to <target>`, `Link as masters`, `Use as artwork`).
- `link-logic` `Link a Logic project…` and `Link a folder…` on the song menu; the Logic project opens with `Open in Logic Pro`.
- `file-groups` the groups on a song (`Masters`, `Mixes`, `Demos`, `Voice memos`, `Stems`, `Logic project`, `Song folder`, `Lyrics`, `Other`) and on a release (`Folder`, `Artwork`, `Visuals`, `Notes`, `Other`, `On plan steps`); kinds Folder, Logic project, Voice memo, Demo, Mix, Master, Stems, Artwork, Visual, Lyrics, Notes, Other; labels `Master 2`, `Mix 7`, tags `Final`, `Cover`, `New`; `Edited <day>`; `Linked by full path.`
- `file-actions` a file's primary action (`Play`, `Open in default app`, `Open in Obsidian`, `Preview <name>`) and its `More actions`: `Mark as final master`, `Attach to a stage`, `Attach to the song`, `Play as B`, `Compare with mix`, `Change kind…`, `Rename…`, `Set version…`, `Show in Finder`, `Copy path`, `Use as artwork`, `Unlink`, `Locate…`, `Add this folder to the library…`.
- `file-dialogs` `Rename <name>`, `Set the version of <name>`, `Change the kind of <name>`, `Attach <name> to a stage`.
- `file-preview` a PNG or JPG opens the `<name>` preview dialog (`Preview <name>`); other types show `No preview here.`; AIFF and CAF open in the default app (`AIFF plays in your default app.`).
- `file-final` `Mark master N as final` (toast `Master N is now the final master.`); unlinking a final master or cover asks `Unlink master N?` / `Unlink <name>?`.
- `file-cover` `Use as artwork` sets the release cover (toast `Artwork set.`).
- `file-missing` `This file is no longer at <path>. Locate it, or unlink it if you deleted it.`, `The <root> folder isn't at <path> anymore.` with `Open Library`.
- `locate` the `Locate <name>` dialog: `Files with the same name`, `Choose a file…`, `Use this file`; toast `Found it. The link is fixed.`; siblings offer `Relink N files`.
- `player` the dock under the page: Play and Pause, position slider (`Position`, `0:12 / 0:03`), `Back 5 seconds`, `Forward 5 seconds`, `Go to song`, `Close player`; keys Space, Left, Right.
- `player-compare` the `Compare A and B` group `A <label>` / `B <label>`, keys `a` and `b`, the `Match levels` switch and its readout (`B is 6.0 dB louder. It's turned down while you compare.`), `No playable mix to compare with yet.`
- `track-play` the play disc on a tracklist row plays the final master.

## How to get to it (user POV)

- Song page `Link files` (strip and Files panel), Files tab of a release, stage menu `Link files…`, plan step menu `Link files…`, File › Link Files…, ⌘L, dropping from Finder.
- Playing: a file row's play button, a tracklist play disc, `Compare with mix` on a master.
- Locate: the missing-file row, the banner, the sleeve's `Locate…`.

## Driving it with Playwright

Preconditions: fixtures from `tests/support/AudioFixtures` (`toneWav`, `silentWav`, `png`) or `MediaFixtures` under `sandbox.root`; link by `answerDialogs(app, [paths])` and the button, or `call(page, 'link-files', ...)` as setup.

- **Link.** open `#/songs/<id>`, `answerDialogs(app, [mix])`, click `Link files` in `#strip-actions`: toast `Linked 1 file to <title>.`; `getByRole('region', { name: 'Mixes' })` contains `Mix 7` and `New`.
- **Final.** in the `Mastering` stage `Mark master 2 as final`: toast, `Masters` region shows `Final`.
- **Play.** `getByRole('region', { name: 'Masters' })` › `Play Master 2`: `getByTestId('player')` shows the song and `/ 0:03`; `Compare with mix` shows the A and B group.
- **Menu.** `Masters` › `More actions`: items by name above; `Rename…` opens `/^Rename /`.
- **Preview.** release Files tab › `Artwork` region › `Preview <name>`.
- **Locate.** move the file with `renameSync`, `windowRefocused(app)`, `Locate…`, `Use this file`.
- **Stored result.** `SELECT kind, label, relative_path, absolute_path FROM file_links`; `songs.final_master_link_id`; the file on disk unchanged.

## Gotchas

- A moved file is only noticed after a window focus event: `windowRefocused`.
- The player is muted: assert text and slots, not audio.
- File dialogs are native: always stub them.
- AIFF masters never play in the player; the button opens the default app (`shell.openPath` is stubbed in e2e).
- Dropping from Finder is faked with a `DataTransfer` (`dropFile` in `tests/e2e/songs.spec.ts`).
