# What's next

The home page: what is late, due this week and coming, the videos to post today, and the songs in the studio. Louis ticks steps here.

## Sub-features

- `next-lede` the one-line summary under the title (`Thursday 8 October 2026. 2 deadlines are late. 2 are due by Friday.`, `Nothing is dated yet.`, `One video to post today.`).
- `next-late` the `Late` group of steps and videos, with `N days late`.
- `next-today` the `Today, <day>` rule and the `This week, until <Friday>` and `Next week, until <Friday>` groups, then `Week of <day>` groups.
- `next-more` `Show N more, until <day>` and `N more after <day>, on each release's plan.`
- `next-tick` a step's checkbox marks it done with the toast `Marked <step> as done.` and `Undo`; automatic steps (mixed, mastered, single out) have a disabled checkbox that completes itself.
- `next-post` a video row (`Performance`, `Cover reveal`...) ticks to `Marked <kind> as published.`
- `next-row-menu` each row's `More actions`: open in the plan, open in Publishing, status changes, edit, link files, move to another day, replace with another series (videos), fix the date.
- `next-open` a row's title opens the release plan (`#/releases/<id>?tab=plan#step-<id>`) or the song.
- `next-studio` the `In the studio` list: songs in progress with their stage (`Mixing of Life's So Fucked Up`), `Needed <day> for <release>`, and `N ideas in Songs`.
- `next-unscheduled` `<release> has no release date yet.` with `Set release date`.
- `next-pilots` `Pilots waiting for a decision`: a series pilot whose three episodes are published (every video of them done or skipped), with `Open`.
- `next-empty` first-run, no-dates and no-studio empty texts.
- `next-celebration` the release-day dialog (see Releases and release day).
- `next-add-song` the `Add song` button in the title strip.

## How to get to it (user POV)

- Sidebar `What's next` (shows the late count), ⌘1, View › What's next, `#/next`; it is the page the app opens on, and the target of `Go to What's next`.

## Driving it with Playwright

Preconditions: for the full page use `seedDemo(sandbox)` and `launch(sandbox, { now: DEMO_NOW })` (clock 2027-07-01); an empty sandbox shows the empty texts at clock 2026-10-08.

- **Sections.** headings `Steps and videos`, `In the studio`, level 3 `Late`, `This week, until Fri 2 Jul`, `Next week, until Fri 9 Jul`; button `Show 27 more, until Thu 26 Aug` (numbers depend on the clock).
- **Tick.** `getByRole('checkbox', { name: '<step>' })` in the row; toast `Marked <step> as done.`; its `Undo` reverts; the sidebar link name changes (`What's next, 2 late deadlines`).
- **Rows.** `[data-agenda-row]` is the focusable row (role group, named by the step); `More actions` inside it opens the menu.
- **Video.** the `Performance` group's checkbox; stored in `posts` as `done` (see Publishing).

## Gotchas

- The late count changes with the clock; assert text from a known clock, not literal numbers from another run.
- Automatic steps cannot be ticked by hand: the checkbox is disabled and carries the `Completes itself when...` text.
- Right-click on a row is native and is not driven.
