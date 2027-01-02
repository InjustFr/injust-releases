# Publishing: the plan of videos

Publishing is a plan of short videos to post, day by day, eight weeks ahead, stored as rows that a fill keeps up to date after every command. Louis moves videos around: the others slide to keep one video per slot. The page also lists the songs in rotation, the next shoot, the videos to cut and a checklist for every post.

## Sub-features

- `pub-lede` the summary (`One video every 2 days, first on Instagram Reels, then TikTok and YouTube Shorts. Darkest Memories is in rotation; Life's So Fucked Up joins on Fri 9 Jul.`).
- `pub-tabs` `Plan`, `Footage`, `Stats` (with `N to match`), `Series`; ⌘⌥1 to ⌘⌥4 (`?tab=footage|stats|series`).
- `pub-posts` the `Posts` list: `N missed in the last 14 days.` with `Show`, `Today, <day>`, `This week, until <Friday>`, `Next week`, `Week of <day>`, release-day rules `Out. <date>, <releases>`, `Show N more, until <day>`, `Nothing planned.`
- `pub-post-row` a post: checkbox (published), kind (`Performance`, `Cover reveal`, `Teaser`...), song, series tag (`· #13`, then `· Studio BTS` for a titled post of a series with several videos), day and countdown, `Shot, to cut.` / `Cut, ready to post.`, picked clips.
- `pub-post-actions` Space published or to do, `p` in progress, `s` skip or reopen, Enter edit, `m` move, `r`, Backspace delete (own posts); toasts `Marked <kind> as published.`, `Skipped <kind>.`, `Reopened <kind>.`, each with Undo.
- `pub-post-menu` `More actions`: `Edit post…`, `Mark as in progress`, `Skip post`, `Reopen post`, `Move to another day…`, `Swap with another video…`, `Replace with another series…` (open videos with no picked clip), `Delete post…` (only posts you added; alert `Delete this post?`), `Open in the plan`, `Mark as shot`, `Mark as cut`, `Not shot yet`, `Not cut yet`, `Pick clips…`.
- `pub-edit-post` `Edit post`: origin line (`Wed 7 Jul 2027, from the plan.`), `Kind of video` (groups `Usual for this song now`, `Other kinds`, `When something happens`), `Song`, `Day`, `Title`, `Notes`, `Series`, `Move…`, `Save`; toast `Saved.` (a first song keeps a shot or cut video in its shoot; replacing or removing a song, or changing the series, makes it not shot)
- `pub-add-post` `Add a post` (button, key `n`): kind, song, day, title, notes; toast `Added <kind> on <day>.`
- `pub-move-post` `Move <kind>`: `New day`, the hint `It takes that day. The videos still to post move along to keep your rhythm.`, `Move post`; toast `Moved <kind> to <day>.` then `N other videos moved along.`; Undo puts every day back, leaving a video whose day or status changed since where it is, and gives blank videos back as blank (a paused series still removes them).
- `pub-swap-post` `Swap <kind> of <day>`: `Swap with`, `Swap videos`; toast `Swapped the videos of <a> and <b>.`
- `pub-replace-series` `Replace <kind> of <day>`: `Series` (not ended, without the current one; the rhythm's preselected), `Song` (`From the rotation`, `No song`, or a song), `Replace video`; toast `<day> is now <series>, <song>.` with Undo.
- `pub-rotation` the `In rotation` list: each song's phase (`Catalogue, since Mon 7 Jun. Next: today, Performance.`), `Joins <day> with its cover reveal.`, grouped joins (`4 songs of Untitled EP join on Fri 20 Aug.` with `Show`), `Stopped <day>`, `Back on <day> with <release>`.
- `pub-promote` `Promote a song…` dialog `Promote a song` (state `Out since <month>`, `Idea`, `Stopped <day>`; `Promote`); row menu `Promote now`, `Promote again`.
- `pub-stop` `Stop promoting on…` dialog `Stop promoting <song>` (day, `Stop promoting`) and `Keep it in rotation`; toasts `<song> is out of rotation.`, `<song> leaves the rotation on <day>.`, `<song> stays in rotation.`
- `pub-next-shoot` `Next shoot`: one group per series with a video to shoot (`Performance`, `Outside series`, …), listed by first day: `The next 20 videos to shoot.`, `9 × Darkest Memories`, `Mark as shot…`.
- `pub-mark-shoot` the `Mark the shoot: <series>` dialog (`Mark the shoot` outside series): `Shot on`, the videos of that series to tick (`Posted`, `Missed`), `Select all`, `Mark N as shot`; toast `Marked N videos as shot.`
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
- **Plan.** `#/publishing`: headings `Posts`, `In rotation`, `Next shoot`, `Shoots`, `Every post`; buttons `Add a post`, `Promote a song…`, `Mark as shot…` (one per next shoot: scope with `getByRole('group', { name: 'Performance' })` inside the `Next shoot` region).
- **Rows.** `[data-post-key="<key>"]` (rhythm keys are `r:<id>`, read from `show-publishing`) and its `[data-post-row]`; focus it and press `s` (skip), `p`, `Enter`, `m`.
- **Dialogs.** row menu items above; dialogs `Edit post`, `/^Move /`, `/^Swap /`, `/^Replace /`, `Add a post`, `Promote a song`, `/^Mark the shoot/`, `/^Stop promoting /`.
- **Stored result.** `SELECT slot, day, kind, status, blank FROM posts`: the fill makes blank rows, an action on a post makes it non-blank; `call(page, 'show-publishing', {})` lists the posts.

## Gotchas

- Every video has a row. The fill makes blank ones and keeps them up to date; a post you skipped, moved, edited, shot or ticked is no longer blank and the fill leaves it alone, except an open rhythm video on an episode day (not matched by a stats row), which the fill slides to the next slot (V2, V8).
- A command's own response is read before the fill: query again to see the new rows.
- `Delete post…` is absent on generated posts.
- The `missed` count and the first-shoot day depend on the clock.
- The `Performance` group exists on both What's next and Publishing: scope to the page or use `.first()`.
- A series episode is a post with a `#N` tag; its kind and day come from the series' videos, and the videos of one episode share `#N`.
