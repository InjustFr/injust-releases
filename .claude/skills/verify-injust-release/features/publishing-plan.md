# Publishing: the plan of videos

Publishing is a computed plan of short videos to post, day by day, eight weeks ahead. Only Louis's actions are stored (posted, skipped, edited, moved, swapped, added, deleted). The page also lists the songs in rotation, the next shoot, the videos to cut and a checklist for every post.

## Sub-features

- `pub-lede` the summary (`One video every 2 days, first on Instagram Reels, then TikTok and YouTube Shorts. Darkest Memories is in rotation; Life's So Fucked Up joins on Fri 9 Jul.`).
- `pub-tabs` `Plan`, `Footage`, `Stats` (with `N to match`), `Series`; ⌘⌥1 to ⌘⌥4 (`?tab=footage|stats|series`).
- `pub-posts` the `Posts` list: `N missed in the last 14 days.` with `Show`, `Today, <day>`, `This week, until <Friday>`, `Next week`, `Week of <day>`, release-day rules `Out. <date>, <releases>`, `Show N more, until <day>`, `Nothing planned.`
- `pub-post-row` a post: checkbox (published), kind (`Performance`, `Cover reveal`, `Teaser`...), song, series tag (`· #13`), day and countdown, `Moved from <day>.`, `No longer in the plan.`, `Shot, to cut.` / `Cut, ready to post.`, picked clips.
- `pub-post-actions` Space published or to do, `p` in progress, `s` skip or reopen, Enter edit, `m` move, `r`, Backspace delete (own posts); toasts `Marked <kind> as published.`, `Skipped <kind>.`, `Reopened <kind>.`, each with Undo.
- `pub-post-menu` `More actions`: `Edit post…`, `Mark as in progress`, `Skip post`, `Reopen post`, `Move to another day…`, `Swap with another video…`, `Back to the plan` (after an edit or move), `Delete post…` (only posts you added; alert `Delete this post?`), `Open in the plan`, `Mark as shot`, `Mark as cut`, `Not shot yet`, `Not cut yet`, `Pick clips…`.
- `pub-edit-post` `Edit post`: origin line (`Wed 7 Jul 2027, from the plan.`), `Kind of video` (groups `Usual for this song now`, `Other kinds`, `When something happens`), `Song`, `Day`, `Title`, `Notes`, `Series`, `Move…`, `Save`; toast `Saved.`
- `pub-add-post` `Add a post` (button, key `n`): kind, song, day, title, notes; toast `Added <kind> on <day>.`
- `pub-move-post` `Move <kind>`: `New day`, `Move post`; toast `Moved <kind> to <day>.`
- `pub-swap-post` `Swap <kind> of <day>`: `Swap with`, `Swap videos`; toast `Swapped the videos of <a> and <b>.`
- `pub-rotation` the `In rotation` list: each song's phase (`Catalogue, since Mon 7 Jun. Next: today, Performance.`), `Joins <day> with its cover reveal.`, grouped joins (`4 songs of Untitled EP join on Fri 20 Aug.` with `Show`), `Stopped <day>`, `Back on <day> with <release>`.
- `pub-promote` `Promote a song…` dialog `Promote a song` (state `Out since <month>`, `Idea`, `Stopped <day>`; `Promote`); row menu `Promote now`, `Promote again`.
- `pub-stop` `Stop promoting on…` dialog `Stop promoting <song>` (day, `Stop promoting`) and `Keep it in rotation`; toasts `<song> is out of rotation.`, `<song> leaves the rotation on <day>.`, `<song> stays in rotation.`
- `pub-next-shoot` `Next shoot`: `The next 20 videos to shoot.`, `9 × Darkest Memories`, `Mark as shot…`.
- `pub-mark-shoot` the `Mark the shoot` dialog: `Shot on`, the videos to tick (`Posted`, `Missed`), `Select all`, `Mark N as shot`; toast `Marked N videos as shot.`
- `pub-to-cut` `To cut`: `N videos shot, not cut yet.`, `Mark as cut`.
- `pub-shoots` `Shoots`: the shoot steps of releases with their status.
- `pub-checklist` `Every post`: the 9 checks (clean 9:16 file, post order, original audio, hook in two seconds, 7 to 30 seconds, caption, comments, pinned posts, release day times).
- `pub-settings` `Publishing settings…` (empty state) and Settings › Publishing (see Settings).
- `pub-empty` `Songs join on their release's cover reveal. You can also promote a song that is already out.` with `Open Releases`.

## How to get to it (user POV)

- Sidebar `Publishing`, ⌘4, View › Publishing, `#/publishing`; a video row on What's next (`Open in Publishing`); a song's `Promotion` fact.
- Today's video: tick it on What's next.
- `#/publishing#post-<key>` (with `?edit=1`) focuses and opens a post.

## Driving it with Playwright

Preconditions: `seedDemo(sandbox)` then `launch(sandbox, { now: DEMO_NOW })` (clock 2027-07-01, 90 s timeout; seeding runs the app three times).

- **Today.** `#/next`: lede `One video to post today.`; `getByRole('group', { name: 'Performance' }).first()` › checkbox `Performance`: toast `Marked Performance as published.`; `Undo` clears it.
- **Plan.** `#/publishing`: headings `Posts`, `In rotation`, `Next shoot`, `Shoots`, `Every post`; buttons `Add a post`, `Promote a song…`, `Mark as shot…`.
- **Rows.** `[data-post-key="r:2027-07-03"]` and its `[data-post-row]`; focus it and press `s` (skip), `p`, `Enter`, `m`.
- **Dialogs.** row menu items above; dialogs `Edit post`, `/^Move /`, `/^Swap /`, `Add a post`, `Promote a song`, `Mark the shoot`, `/^Stop promoting /`.
- **Stored result.** `SELECT slot, day, kind, status FROM posts` has a row only after an action; `call(page, 'show-publishing', {})` lists posts with `recorded`.

## Gotchas

- Untouched posts have no row: they are recomputed. A post you skipped, moved, edited or ticked has one.
- `Delete post…` is absent on generated posts.
- The `missed` count and the first-shoot day depend on the clock.
- The `Performance` group exists on both What's next and Publishing: scope to the page or use `.first()`.
- A series episode is a post with a `#N` tag; its kind and day come from the series.
