# Tasks: sharing with Super Productivity or MossyDew

Louis tracks his day in Super Productivity (SP) or in MossyDew, his web task manager (https://mossydew.mossyleaf.studio). Injust Release can share its tasks with one of them at a time (the **target**), so he ticks them in one place. Super Productivity speaks two documents, the **task feed** and the **journal** (`src/contract/taskFeed.ts`); MossyDew is driven through its generic API (`/api/v1`, described in MossyDew's `docs/business/integrations.md`, P1–P7).

With Super Productivity, the two apps never talk over the network and never write in each other's folders: Injust Release writes a **task file** in its own data folder, a small SP plugin kept in this repo (`integrations/super-productivity/`) reads it, keeps an "Injust Release" project in step, and writes a **journal** of Louis's ticks in its own folder, which Injust Release only reads.

With MossyDew, Injust Release builds the same feed, reads what changed in MossyDew and sends it only the difference, over HTTPS. Injust Release talks over the network **only while the MossyDew target is on, and only to the address Louis entered**.

```
Injust Release ─► <data folder>/super-productivity/tasks.json ─► plugin (every 60 s, on SP focus, 2 s after a hook)
Injust Release ◄─ ~/Library/Application Support/injust-releases-sp/journal.json ◄─ plugin

Injust Release ◄─ GET <address>/api/v1/tasks/changes ◄─ MossyDew (after a change, every 30 s, on focus, at start, on a new day)
Injust Release ─► POST <address>/api/v1/projects, /api/v1/tasks/batch ─► MossyDew
```

## Rules

- **T1** **Sharing** is off by default. Turning it on creates this install's sharing row (a new instance ULID) and writes the task file at once; if that write fails, sharing stays off and the reason is shown. Turning it off writes one file with `state: "paused"`: the plugin stops and never deletes anything in SP. Switching is not itself a change (no backup, no new file after it). — `TaskSharing`, `ConfigureTaskSharingHandler`, `configureTaskSharingChannel`, `TaskFeedUnwritable`
- **T2** The task file lists as **open**: open plan steps with a deadline (P2) that are neither gated (X1) nor single slots (X4), of every release, shoots and posting steps included; open Mixing and Mastering stages with a needed-by day (X3), dated on it; the current stage (G5) of each song in progress (S4, not shelved) not already listed, undated; open posts that are not posting steps and not missed, from today to today + 56 (V2); each **next shoot** (V14, one per series) as one item, dated on the day its first video goes out, with one line per song; the **cut** of each open video that is shot and not cut, posting steps included, dated on its post's day. It lists as **closed** the steps, stages and post records done or skipped in the last 30 days, the cuts done in the last 30 days (or closed with their post), and each shoot marked in the last 30 days, once per stored shoot (V14; videos shot on their own once per instant). An id in neither list was removed from Injust Release. — `TaskFeed`, `PublishTaskFeedHandler`
- **T3** Item ids are `step:<id>`, `stage:<id>`, `post:<PostKey>`, `cut:<PostKey>` and `shoot:<PostKey>` (one per next shoot, V14, titled with its series: "Shoot 1 video: 1 Hour / 1 Song"; the key of the shoot's first video; once marked, the first video of its stored shoot); cut and shoot items go out as `kind: "post"`, tagged Cut and Shoot. The tags are Super Productivity's tags; In MossyDew every item is a plain task, and only the first tag of a step or of a dated stage is used, the release added to its title (T16). They never change: a generated post keeps its id when it is ticked, edited or moved (V9), so the SP task stays the same task. A posting step is one item, `step:<id>`, titled as its video ("Track by track: She needs help", like a post) with its release as its tag, whose notes name its video (P15); its cut and the shoot it opens are `cut:s:<step>` and `shoot:s:<step>`, and `post:s:<step>` is never shared. — `TaskItemId`
- **T4** The file is written atomically (exclusive hidden part file, fsync, rename) to `<data folder>/super-productivity/tasks.json` 2 s after the last successful command, at start, when the day changes (D1), when sharing is switched and once more when the app quits with a change not yet written; `seq` grows by one per write; titles and notes are in the app's language (A1); the notes of an open post or posting step end with its clip line (J12: the clips picked for it, or how many of its song and kind are left, or that none is), so picking a clip or running out of stock rewrites the task; `rev` is the first 8 hex characters of the SHA-256 of the title, day, tags and notes, so the plugin rewrites a task only when it changed. A failed write is recorded (B3 style) and shown in Settings; it never blocks anything. — `TaskSharingScheduler`, `PublishTaskFeedHandler`, `NodeTaskFeedStore`, `Sha256Digest`, `MessageCatalogueTitles`
- **T5** The journal is **read only**, from `~/Library/Application Support/injust-releases-sp/journal.json` (the path is fixed by the app; `INJUST_SP_BRIDGE_DIR` replaces it only when unpackaged, for e2e), every 30 s, when the window gets focus and at start, only when its size or modification time changed. It is opened once, never through a symlink, and read only up to 4 MB: a larger file counts as missing. A file that is not a journal, a newer major `version` or a heartbeat from another `instance` is ignored and shown as a status line. — `NodeJournalReader`, `ApplyTaskJournalHandler`, `JournalEvents`
- **T6** Events of this instance are applied in `seq` order, **one transaction per event** that also stores `applied_through = seq`, so each applies **exactly once**, even across a crash or a restart; a journal with a new `epoch` (the plugin was reinstalled) restarts the count. The next task file acknowledges them (`journal.appliedThrough`). — `ApplyTaskJournalHandler`, `TaskSharing::applied()`, `TaskSharing::expects()`
- **T7** **Resolution** (last writer wins; one clock, one Mac): `done` closes an open item as done with the event's time as `completedAt` (capped at now; a generated post gets its record, V8); `reopened` reopens a closed item only when the event is later than its `completedAt`, otherwise it is refused (`tasks.closed_later_in_injust`); `skipped` skips an open item; anything else (already in that state, unknown or removed item) changes nothing. Domain refusals (G3, a gated step) are refused with their own reason. — `EventResolution`, `ClosedLaterInInjust`, `PostRows`
- **T7b** A tick on a **shoot** stores a shoot on the tick's day of its series holding every video of the next shoot that holds its first video (or that video alone when it left the shoot), shot at the tick's time, and no other series' videos; an untick marks not shot the videos of its shoot that are not cut, and the shoot goes when nothing is left in it. A tick on a **cut** marks that video cut and, when it is still to do, in progress (a posting step's own step goes in progress); an untick takes it back to shot and leaves its status. Deleting a shoot or a cut there (`skipped`) changes nothing, and the next feed lists it again. — `ApplyTaskJournalHandler`, `ShootBatch`
- **T8** The last 20 refusals are kept, reported in the next task file (the plugin reopens or re-ticks the SP task and says why in a snack) and listed in Settings with their translated reason. — `TaskSharing::refuse()`, `TaskSharingViews`, `settings/taskStatus.ts`
- **T9** Gated steps and single slots are never shared: their Mixing and Mastering stages are, dated on the gate's day, with "1 of 5 mixed" in their notes; the gate closes itself in Injust Release when the last stage is ticked anywhere (X2). Missed posts are never shared (V10). — `TaskFeed`
- **T10** **Dates go from Injust Release to SP only.** An SP day is a plan, an Injust Release date a deadline: planning a task on another day in SP never moves an Injust Release deadline, and the plugin keeps Louis's SP day when he re-planned or timed the task there (the notes still show the deadline). — `TaskFeed` (one-way `due`), the plugin's `core.ts`
- **T11** The sharing state, MossyDew's links and cursor included (T16), belongs to this install: never exported (B7), kept by a restore (B5); a dev build or a fresh install has its own instance, whose events the other ignores. — `SqliteRestorer`, `TaskSharing`, `SqliteTaskSharingRepository`, `SqliteMossyDewLinkRepository`
- **T12** The plugin reaches Louis only through **Save the plugin…** (B8): a zip bundled with the app, copied to the path of a save dialog opened by main. — `SaveSuperProductivityPluginHandler`, `saveSpPluginChannel`, `BundledPluginArchive`, `PluginUnavailable`
- **T14** The **target** is Super Productivity (the default, T1–T13 as written) or MossyDew, one at a time: there is still one sharing row and one instance (T11); the feed `seq` and the journal count (T6) are Super Productivity's. Switching the target while sharing is on is switching off then on: Super Productivity gets a feed with `state: "paused"` when it is left, MossyDew just stops (nothing is sent to it); the new target gets everything at once; nothing is deleted on either side; if the new target refuses, sharing stays off and the reason is shown (T1). — `TaskTarget`, `TaskSharing::retarget()`, `ConfigureTaskSharingHandler`, `TaskSync`
- **T15** MossyDew's **address** is `https://…`, or `http://` only for `localhost`, `127.0.0.1` or `[::1]` (to test against a local MossyDew), with no user, password, query or fragment, at most 500 characters, stored without its trailing slash in the sharing row. The **token** (at most 1000 characters) is sealed with Electron's `safeStorage` (its key lives in the macOS keychain) through the `SecretBox` native port and stored sealed in the sharing row; it is never shown again ("A token is saved"), never exported (B7), never logged, and sent only as `Authorization: Bearer <token>` to that address. Turning MossyDew on needs both. The token is a MossyDew **API token named exactly Injust Release** (MossyDew › Settings › API access): the name is how MossyDew finds the tasks already shared. — `MossyDewUrl`, `InvalidMossyDewUrl`, `MossyDewTokenMissing`, `SecretBox`, `ElectronSecretBox`, `configureTaskSharingChannel`
- **T16** MossyDew gets the plan as plain tasks. **Shared** are the open items of T2 that are late, due within 14 days of Injust Release's today, or undated; the rest waits here until its day nears. Each is a task of the project **Injust** (berry, asked for only when a task must be created) with `externalId` = the item id and `externalRevision` = its `rev`; its title is the item's, followed by ` · <release>` (the first tag) for a step and for a stage with a due date, cut to 200 characters; notes are the item's `block`, the deadline its `due`; the planned day is never sent. One **sync** runs at the moments of T4 and T5 (after a change, at start, on focus, every 30 s, on a new day), never two at once. It first reads `GET /api/v1/tasks/changes` since the stored cursor (none the first time). A linked task whose `done` differs from the state last known here is `done` (at its `completedAt`) or `reopened` (at its `updatedAt`); a linked task in `deleted`, matched by task id, is `done` when it has a `completedAt` and was last known open, `skipped` when it was open; these are applied as T6–T8 say, one transaction per event, and the new cursor is stored once they are all applied, so a change delivered twice applies nothing the second time. Tasks without an `externalId` are ignored and never stored or logged. It then sends the difference between the plan and the **links** (item id, task id, revision, last known done state) with `POST /api/v1/tasks/batch`, at most 200 operations a request and none when nothing changed: create what is missing; edit title, notes, deadline and revision only when `rev` changed, so edits made in MossyDew survive until the item changes; reopen a task done there while its item is open here; complete an open task whose item is done here; delete an open task whose item is skipped, gone or due later than the 14 days. A done task is never deleted. — `SyncMossyDewHandler`, `MossyDewDifference`, `HttpMossyDewApi`, `SqliteMossyDewLinkRepository`, `TaskSync`
- **T16b** A sync may be **interrupted** anywhere. Creating an existing `externalId` answers that task, and a task found in the changes without a link is **adopted** by its `externalId` (the first sync adopts what MossyDew already has: no duplicate, no rewrite when the revision matches, and a task done there while its item is open counts as ticked). A link is marked as being deleted before its task is deleted, so our own deletion is never read as `skipped`, and is retried until MossyDew answers. In a batch each operation has its own result: 404 means the task was deleted there (the next read says so), 422 on complete or reopen that it was already in that state; one refused operation never stops the others. The links and cursor belong to one address and token: changing either forgets them and starts again from an empty cursor. Switching off, or to the other target, just stops: nothing is sent or deleted. — `SyncMossyDewHandler`, `ConfigureTaskSharingHandler`
- **T17** A failed request never blocks anything. Requests time out after 10 s, never follow a redirect, send no cookie, and an answer over 16 MB is refused. They run outside the command queue, except the first sync of switching on, which the switch waits for; what they change is written in the same synchronous transactions as with the files. A sync that fails is shown in Settings: 401 or 403 as "MossyDew refused the token", anything else (no answer, a timeout, a redirect, another status, an unreadable answer) as "MossyDew can't be reached"; the next one is 30 s later. Settings also shows the last successful sync. — `HttpMossyDewApi`, `MossyDewRequest`, `MossyDewRefusedToken`, `MossyDewUnreachable`, `settings/taskStatus.ts`
- **T13** The plugin only reads Injust Release's task file and writes only its journal (`~/Library/Application Support/injust-releases-sp/`, created by the plugin) and its own state through SP's plugin storage. Its file access is three fixed node scripts (`stat`, `read`, an atomic write) that require only `fs`, `path` and `os`, take every value through `args`, refuse paths that climb out of the home folder, read no file larger than 4 MB or reached through a symlink, write the journal through an exclusive part file and never into a folder that is a symlink, and never contain a word that makes SP spawn `node`. It makes no network request (an ESLint rule, a test and the build check it). — the plugin's `scripts.ts`, `SpPluginScripts.test.ts`, `NoNetwork.test.ts`

## What the plugin does in Super Productivity

- It finds or creates the project **Injust** (or uses the one Louis picks in its panel) and one tag per release, plus Studio, Shoot, Cut and Posts (SP plugins cannot delete tags).
- It creates a task for each open item due within the horizon (14 days by default; 7, 14, 28 or everything), overdue, or an undated studio stage (when studio stages are on): first a task titled "Injust Release", then at once its title, notes and day in one update, so SP's short syntax (`#tag`, `+project`, `@date`, `2h`, links) never parses an Injust Release title and the Today default day is overridden.
- Its notes end with `---`, the Injust Release notes and a hidden marker `<!-- injust:<id> -->`; Louis's notes above the line are never touched, and after a reinstall the plugin relinks tasks by their markers before creating anything.
- A tick in SP is journaled as `done` with the tick's time; an untick after Injust Release closed the item as `reopened`; a task Injust Release acknowledged but kept open (reopened there, or refused) is reopened in SP with its day restored.
- An item closed in Injust Release is ticked in SP (done) or retired (skipped). An item removed from Injust Release is retired: deleted when untouched (not done, no time tracked, no subtasks, no notes of Louis's, the plugin's own title), otherwise kept, no longer managed and listed in the panel.
- Deleting a task in SP is never taken as done: after 10 s (SP's Undo), the plugin asks "Skip “{title}” in Injust Release too?" with **Skip in Injust Release** or **Only remove it here**.
- A deleted Injust project pauses the plugin ("Create the project again" or "Stop syncing"); it is never recreated silently.
- Picking another project in the panel, or Create the project again, moves the sync there: the tasks left in the old project are retired (deleted when untouched, otherwise kept and listed), the items removed with Only remove it here come back, and every open item is created in the new project. Tasks that vanish with a deleted project are never taken as deletions, so deleting the old project afterwards asks nothing.
- The panel (menu entry "Injust Release") shows when Injust Release's file was last read, Sync now, the project, the horizon, studio stages, the changes Injust Release refused and the tasks Injust Release no longer tracks.

## Task file, format 1

`src/contract/taskFeed.ts` holds the types both sides use.

```json
{
  "format": "injust-releases/task-feed", "version": 1,
  "instance": "01JA2Z5Q6M8N0P2R4T6V8X0Z2B", "seq": 214,
  "generatedAt": "2027-07-01T07:15:02.120Z", "today": "2027-07-01", "language": "en", "state": "on",
  "journal": { "epoch": "k3Jd9aQe", "appliedThrough": 37,
               "refused": [ { "event": 36, "item": "stage:01J8ZQ…", "reason": { "type": "stage.lyrics_before_melody", "params": {} } } ] },
  "open": [
    { "id": "step:01J9W4…", "kind": "step", "rev": "5b10aa71", "title": "Cover revealed", "due": "2027-07-09",
      "tags": ["Life's So Fucked Up"], "block": "Life's So Fucked Up, due Fri 9 Jul (D−21).\nVideo: Cover reveal, Life's So Fucked Up.\nInstagram Reels first, then TikTok and YouTube Shorts." },
    { "id": "stage:01J8ZQ…", "kind": "stage", "rev": "77b0a1f3", "title": "Mixing: She Needs Help", "due": "2027-07-09",
      "tags": ["Untitled EP"], "block": "Needed for Final mixes approved (Untitled EP), Fri 9 Jul: 1 of 5 mixed." },
    { "id": "stage:01J7KD…", "kind": "stage", "rev": "0e5c9b11", "title": "Vocal tracking: Never Good Enough", "due": null,
      "tags": ["Studio"], "block": "Current stage, 10 of 13." },
    { "id": "post:r:2027-07-03", "kind": "post", "rev": "a9d4e600", "title": "Guitar playthrough: Darkest Memories", "due": "2027-07-03",
      "tags": ["Posts"], "block": "Instagram Reels first, then TikTok and YouTube Shorts.\nClose-up on the fretboard, slow then full speed, tab on screen. 30–60 s." }
  ],
  "closed": [
    { "id": "step:01J9W1…", "status": "done", "at": "2027-06-10T17:02:11.000Z" },
    { "id": "post:r:2027-06-29", "status": "skipped", "at": "2027-06-30T08:00:00.000Z" }
  ]
}
```

- Titles: a step's own title or its catalogue title; a stage "{stage}: {song}"; a post "{title or kind}: {song}" (or "{title or kind}" with no song), the kind falling back to its series' name (Y7), then "Video"; the notes of a post in a series start with "{series}, #{n}." (Y11). Release names go in tags, never in titles.
- The notes are plain text built from the views; no line starts with `#`, `+` or `@`.

## Journal, format 1 (written by the plugin)

```json
{
  "format": "injust-releases/sp-journal", "version": 1, "epoch": "k3Jd9aQe", "plugin": "1.0.0", "sp": "17.1.7",
  "writtenAt": "2027-07-01T08:20:45.020Z",
  "feedSeen": { "instance": "01JA2Z…", "seq": 214, "at": "2027-07-01T07:16:01.000Z" },
  "events": [
    { "seq": 38, "instance": "01JA2Z…", "item": "step:01J9W3…", "type": "done", "at": "2027-07-01T08:20:44.512Z" },
    { "seq": 39, "instance": "01JA2Z…", "item": "post:r:2027-07-03", "type": "skipped", "at": "2027-07-01T08:21:10.000Z" }
  ]
}
```

It holds only the events Injust Release has not acknowledged. `feedSeen.at` is the heartbeat Settings shows ("Super Productivity read the tasks today at 09:14.").

## On screen

**Settings › Tasks** (right after Backups): the switch **Share tasks with Super Productivity** (or **with MossyDew**), the sentence saying what goes over the network (nothing for Super Productivity), the target, **Share with** Super Productivity or MossyDew. Under Super Productivity: **Save the plugin…** (works whether sharing is on or off; disabled with a note when the zip is missing from this copy of the app) and the install steps. Under MossyDew: its address and the token (a password field; "A token is saved" once one is). While sharing is on, changing the target, the address or the token shows **Apply**. Then the status: when SP last read the tasks, how many changes it sent and when, each refused change with its reason (in ink, never red), a journal Injust Release cannot use, and, in ember, a task file that could not be written with Show in Finder (the data folder). With MossyDew the same lines name MossyDew, the failed line has no Show in Finder, and a refused token or an unreachable MossyDew is a status line. The page refreshes when changes arrive from SP. The section is `components/settings/SettingsTaskSharing.vue`, its lines come from `settings/taskStatus.ts`.

## Install (what Louis does, once)

1. Injust Release › Settings › Super Productivity: switch on **Share tasks with Super Productivity**, then **Save the plugin…** (default `~/Downloads/Injust Release for Super Productivity.zip`).
2. Super Productivity › Settings › Plugins › Upload plugin: choose the zip, turn it on, and in the system-access dialog tick **Remember my choice** (otherwise SP silently does not load it after its next restart), then Grant.
3. Within a minute SP has an **Injust** project with the overdue items and the next two weeks of steps, needed-by stages, studio stages and videos, tagged by release, Studio, Shoot, Cut and Posts.

## Manual acceptance on Super Productivity 17.1.7 (done once by Louis; agents never open, quit or change SP or its data)

1. Upload the zip, turn the plugin on, grant with Remember my choice.
2. First sync: the Injust project, tags and tasks appear; titles with `#`, `+` or `@` are kept as written.
3. Tick a task in SP: Injust Release shows it done within a minute (at once when Injust Release gets focus). Tick a step in Injust Release: SP ticks it.
4. Delete a task in SP: after 10 s the dialog asks; try both answers.
5. Quit and reopen SP: the plugin loads again without asking.
6. Tick a task in SP's phone app: it reaches Injust Release through SP's sync within about two minutes.
7. Re-plan a task to another day in SP, then move its deadline in Injust Release: SP keeps Louis's day, the notes show the new deadline.
8. Delete the Injust project in SP: the plugin pauses and offers Create the project again or Stop syncing.
