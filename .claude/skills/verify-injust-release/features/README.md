# Injust Release feature map

This map lists every screen, dialog, menu entry, setting and shortcut a user meets, and every way to reach each one. Read `../SKILL.md` first (launch, doctor, drive, evidence, cleanup), then open the file for the area: each has `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright` and `Gotchas`.

## Baseline

- The app starts from an empty sandbox on What's next. The clock is `2026-10-08T09:00:00+02:00` (Thursday) unless a recipe passes another (`DEMO_NOW` 2027-07-01, `FOOTAGE_NOW` 2027-08-20, `STATS_NOW` 2027-10-22). Language English.
- Never touch real paths: every file you link, back up or export lives under `sandbox.root` or `sandbox.home`.
- A proof is a screenshot before and after, a visible assertion, and a second view of the stored result (database read-only, or a file).
- The tour (`../scripts/tour.verify.ts`) goes to every screen and opens every dialog or menu listed below that can be reached without a native right-click or a second app, asserts the named handle and screenshots it to `.verify/evidence/tour-<name>.png`. `scripts/songs-stages.verify.ts` is the shortest worked example (add a song, tick a stage, read the database).

## Features by area

- [App shell](./app-shell.md): sidebar and Coming out list, title strip and Back/Forward, rail, skip link, application menus (Injust Release, File, Edit, View, Window, Help), keyboard shortcuts and the Keyboard shortcuts sheet, toasts and Undo, confirmation dialogs, drop zones, right-click menus, not found page, Credits and licences.
- [Welcome and first run](./welcome-onboarding.md): Welcome page, Where are your files, library folder suggestions, language, Start.
- [What's next](./whats-next.md): the home page, Late, Today, This week, Next week, Steps and videos, In the studio, ticking steps and videos, pilots waiting, no release date notice, empty states.
- [Releases](./releases.md): the Releases shelf (Albums and EPs, Singles, sleeves, countdowns), New release dialog, set or change the release date, Edit release, Change type, Delete release, release day dialog ("is out"), DistroKid already-uploaded warnings.
- [Release page](./release-page.md): Overview, tabs, sleeve back cover and tracklist, artwork, UPC box, Add songs, Mark a track as single, Attach to an EP or album, Detach, Facts, Checks (warnings), Next on the plan, Notes, Results, catch-up banner (mark overdue steps done or skipped), Files tab, Find files.
- [Release plan](./release-plan.md): Plan tab, Weeks and Phases views, steps and gates, Add a step, Edit step, Move step, Fix this date, Delete step, plan template update, Restore template steps, shoot hints.
- [Release sheet and credits](./release-sheet.md): Sheet tab, DistroKid and SACEM blocks, Copy, Save as text, checks, genres, release info, credits dialog, Credit yourself, people (contributors), declared to SACEM, lyrics lint.
- [Songs](./songs.md): the Songs list, filters (Ideas, In progress, Finished, Shelved), Find a song, sort, Add song, Add to a release, Delete song, shelving, Review ideas.
- [Song page](./song-page.md): stages (13, locked Lyrics, Edit stages, masters), facts (tempo, key, tuning, duration, ISRC), Song details, release info, credits, promotion, footage fact, shelve, notes, lyrics, Complete all stages.
- [Linked files and the player](./files-and-player.md): Link files, drop, Logic project, folder, file kinds and groups, final master, artwork and cover, rename, version, kind, unlink, missing file and Locate, preview, the docked player, Compare A and B, Match levels.
- [Library](./library.md): Library page, library folders (add, name, rename, change location, remove), missing folder banner, Import song folders wizard and report with Undo, Find files to link suggestions.
- [Publishing: the plan of videos](./publishing-plan.md): Publishing page, Posts, missed, In rotation, Promote a song, Stop promoting, Next shoot, Mark as shot, To cut, Shoots, Every post checklist, Add a post, Edit post, Move post, Swap videos, Replace with another series, skip, in progress, delete post.
- [Footage library](./footage.md): Footage tab, Import clips, shoots, tag, pick for a post, Pick clips, mark used, filters (Ready, Picked, Used, Not sorted), bulk selection, Quick Look.
- [Stats](./stats.md): Stats tab, Import stats files, To match (Song, Post, Ignore), Posted not ticked, Overview, Progression, By series, By song, Videos, By kind of video, Spotify songs, Files and Remove import, Results on releases and songs, Promotion review.
- [Series](./series.md): Series tab, New series, rhythm feeds, pilot, keep, pause, resume, end, start again, delete, episodes, series tag on posts.
- [Settings, backups and data](./settings.md): Language, Appearance, Artist, People you credit, Library folders, Publishing rhythm and platforms, Backups (Back up now, automatic, at quit), Tasks (Super Productivity, MossyDew), Export data, Restore from export, About, Open Data Folder, Show Log File.

## Not driven

- Native right-click menus (every row has one) and the Edit, Window and macOS menu roles.
- Welcome's folder suggestions (covered by `tests/e2e/onboarding.spec.ts`), the plan template-update dialog (needs a plan made from an older template), the `DistroKid already uploaded` warnings, MossyDew task sharing (talks to an outside service), Help › Open Data Folder and Show Log File (open Finder), Restore from export (covered by `settings-data.spec.ts` and `backup.spec.ts`), the automatic backup timer and the quit-time backup.
- Sounds: the e2e window is muted.
