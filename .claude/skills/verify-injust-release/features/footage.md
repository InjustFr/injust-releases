# Footage library

Every video Louis shot, by song: imported from a shoot's folder, tagged with a song and a kind of video, picked for a post, marked used. Nothing plays inside the app: a clip opens in its own app.

## Sub-features

- `footage-lede` `Every video you linked, by song. A clip opens in its app: nothing plays here.`
- `footage-filter` the `Show` filter: `All`, `Ready`, `Picked`, `Used`, `Not sorted`.
- `footage-shoots` `Shoots`: the shoot and editing steps (`Video shoot`, `Post-release shoot`, `Photo shoot`) and shoots by day and series (`Shoot of <day>, <series>`) with `N clips, N ready.`, `Done <day>`, `Not done yet`, `Skipped`, their folder, `Show N more steps`.
- `footage-import` `Import clips…` (page, shoot rows, song page, plan steps): `Where do these clips go?` (steps, songs, shoots, `New shoot…` with its `Series` and `Shot on`), then `Import clips: <target>`: each video with a guessed song and kind (`Song of <name>`, `Kind of <name>`), `1:12, horizontal`, `Link the folder too`, bulk `For the 5 ticked videos:` song and kind, `Import N clips`; report `Imported N clips. Nothing in your folders was changed.` with `Undo import`, `Show the clips`, `Done`.
- `footage-clip-row` a clip: name, duration and orientation (`0:13, vertical`), song, kind, state (`Ready`, `For <day>'s post`, `Used <day>`), source line (`Video shoot, <release>.`), `Missing`.
- `footage-clip-menu` `More actions`: `Tag…`, `Pick for a post…`, `Unpick`, `Mark as used…`, `Mark as unused`, `Import clips…`, `Quick Look`; keys Enter open, Space Quick Look, `t` tag, `p` pick.
- `footage-tag` `Tag <name>` / `Tag N clips`: `Song`, `Kind of video`, `Keep each clip's song`, `Save`; toast `Tagged <name>.`
- `footage-pick-post` `Pick <name> for a post`: the open posts of the next 8 weeks and last 14 days; toast `Picked <name> for <day>'s post.`
- `footage-pick-clips` from a post: `Pick clips: <kind>, <song>, <day>`: `Ready for this post`, `Other clips of <song>`, `Pick N clips`, `Pick no clip`; clips shot for the video's series come first.
- `footage-used` `Mark <name> as used`: `Went out on`; and automatic marking when the picked post is ticked.
- `footage-bulk` the selection bar `N clips selected.` with `Tag…`, `Mark as used…`; shift-click ranges, `Select all`.
- `footage-empty` `No video linked yet. Import a shoot's clips from its folder, or drop videos on a shoot step, a song or a stage.`; `No clip here with this filter.`
- `footage-song` a song's `Footage` fact with `Open Footage`; a plan step's `N clips, N ready.`
- `footage-post-line` on a post: `Clip: <names>.`, `N clips of <song> ready.`, `No clip of <song> left: import the next shoot's clips.`, `Which clip went out?`

## How to get to it (user POV)

- Publishing › `Footage` tab (⌘⌥2, `?tab=footage`).
- `Import clips…` on a song page, a shoot row, a plan step, or the `Footage` tab; dropping videos on a shoot step, a song or a stage.
- Pick: a post's menu `Pick clips…` or a clip's `Pick for a post…`.

## Driving it with Playwright

Preconditions: `seedFootage(sandbox)` from `tests/e2e/support/footage.ts` (demo plus a done video shoot and a folder of five clips), `launch(sandbox, { now: FOOTAGE_NOW })`, `answerDialogs(app, [world.folder])`; the tour (test 4) does it.

- **Import.** `#/publishing?tab=footage`: `[data-shoot="video_shoot"]` containing `Untitled EP` › `Import clips…`: dialog `/^Import clips: Video shoot/`; `Import 5 clips` then `Done`; the shoot says `5 clips`.
- **Clip.** `[data-clip-row]` filtered by name; `More actions` items above; checkbox `Select <name>`; `[data-clip-bar]` says `1 clip selected.`
- **Dialogs.** `/^Tag /`, `/^Pick /`, `/^Mark .* as used/`.
- **Stored result.** `call(page, 'show-footage', {})` lists clips with song, kind and state; the `clips` table; folder size and mtime unchanged.

## Gotchas

- Clips are `.mov` or `.mp4` headers written by `writeMp4`; the app reads only headers.
- A clip without a kind is not counted by the plan.
- A used clip is not offered for picking.
- `IMG_*` names get `Not sorted`; the song and kind guesses come from the file name.
