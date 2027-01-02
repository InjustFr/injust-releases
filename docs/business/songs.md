# Songs

> A song belongs to the catalogue, not to a release: an album and its singles share the same song, with the same stages, files, final master and ISRC.

- **S1** A song has a **title** (1–120 characters after trimming and collapsing spaces). Titles are not unique. — `Song::create()`, `Song::rename()`, `Title`, `EmptySongTitle`
- **S2** Optional traits, shown as the song's facts:
  - **tempo**: 20–400 BPM, rounded to 2 decimals;
  - **key**: one of the 24 major or minor keys, stored as `<tonic>:<mode>` (`C#:minor`), with the tonics C, C#, D, Eb, E, F, F#, G, Ab, A, Bb and B;
  - **tuning**: free text, up to 40 characters, for example "Half-step down";
  - **duration**: 1–5999 s;
  - **ISRC**: 12 characters, uppercase, hyphens and spaces removed (`^[A-Z]{2}[A-Z0-9]{3}\d{7}$`). An ISRC identifies one recording, so **two songs cannot share one**. A song that joins another release keeps its ISRC and its final master; a different master (remaster, radio edit) is a new recording and gets its own song.
  - An empty value clears the trait.
  — `SongTraits`, `MusicalKey`, `Isrc`, `EditSongHandler`, `InvalidBpm`, `UnknownMusicalKey`, `InvalidDuration`, `InvalidIsrc`, `DuplicateIsrc`, unique index `songs_isrc`
- **S3** A new song gets the **default stages** (13, all to do; see the stage template below). A song created by the folder import has Ideation in progress. — `Song::create()`, `DefaultStageTemplate`, `ImportSongFoldersHandler`
- **S4** A song's **state** is derived:
  - **shelved** when shelved;
  - else **finished** when every stage is done or skipped (and there is at least one stage);
  - else **idea** when no stage other than Ideation is in progress or done;
  - else **in progress**.
  - **Released** is a separate flag: the song is on an out release (D ≤ today);
  - its **release metadata** (version, language, explicit, instrumental, preview start, ISWC, publisher, follow PHONO; U3, U4), its **lyrics** (U5), its **SACEM declaration** day (U6) and its **writers and credits** (U8, U9) are part of the song's view, for the release sheet ([sheet.md](sheet.md)).
  — `SongStates`, `SongViews`, `SongReleaseInfoViews`
- **S5** **Shelving** hides a song from the default lists. It is refused while the song is on a release that is not out (an unscheduled release counts as not out). Unshelving is always allowed, and adding the song to a release unshelves it (K4). Shelving or unshelving twice changes nothing. A shelved song is out of the publishing rotation from its shelved day and cannot be promoted (M5). — `Song::shelve()`, `ShelveSongHandler`, `SongOnUpcomingRelease`, `PromotionTimeline`
- **S6** **Deleting a song** removes it from every tracklist, **singles included**, and renumbers them, then deletes its stages, links (and so the clip rows of those links), promotion marks, post records, writers, credits and remembered stats matches, clears it from its stats rows and song timelines, which stay as unmatched (N8), and clears the song of every other clip, which keeps its picks and used day (J10) (**never the files**, and never the people credited, U7); its generated posts go to other songs (M5). A single left without tracks keeps its parent and shows W4. This bypasses K5 and K12 on purpose. Undoing an import (I9) deletes its songs the same way. — `SongRemoval`, `DeleteSongHandler`, `UndoSongFolderImportHandler`, `Release::removeTrack()`, FKs `ON DELETE CASCADE` (`song_writers`, `song_credits`, `clips` included)
- **S7** The **final master** is a link of kind master attached to the song. Choosing another link (another kind, a stage's link, another song's link) is refused, and unlinking it clears the choice. When none is chosen, the UI suggests the highest version. — `Song::chooseFinalMaster()`, `ChooseFinalMasterHandler`, `FinalMasterNotOfSong`, FK `songs.final_master_link_id ON DELETE SET NULL`
- **S8** **Master versions** are parsed from the file name when the link is created ("Mastering03" → 3, "Master02" → 2, "Mix 7" → 7) and can be edited. Masters are listed by version (highest first; none last), then by date added (newest first). — `MasterVersion`, `SongViews`, `FileLinkViews`
- **S9** **My take** (Like, Not sure, Don't like) and **How close it feels** (Rough, Getting there, Nearly there) are Louis's own opinion on a song. Both are optional, empty on a new song, clearable, and set in any state; each is changed by its own command, with one Undo that puts back that field's previous value only, and choosing the stored value changes nothing. They never change stages, progress (G4), state or ink, nothing changes them, and "Don't like" hides nothing (only shelving does, S5). What he likes and doesn't goes in the notes. — `Song::judge()`, `Song::gauge()`, `ChooseSongTakeHandler`, `ChooseSongClosenessHandler`

## Stages

Stages split a song's production into big steps. Louis improvises in session, so a stage is a whole step, never a micro-task.

- **G1** A stage is **to do**, **in progress**, **done** or **skipped**.
  - Any change is allowed except G3. Setting the status a stage already has changes nothing.
  - Leaving "to do" for the first time (to in progress or done) records `startedAt`.
  - Done or skipped records `completedAt`; reopening clears it.
  — `Song::setStageStatus()`, `Stage::withStatus()`, `WorkStatus`
- **G2** Stages are ordered. Reordering must list exactly the song's stages: the same number of ids, **no duplicates**, and the same set. — `Song::reorderStages()`, `StageOrderMismatch`
- **G3** **Lyrics** cannot be **started** (in progress or done) while the song's **Vocal melody** stage exists and is still to do, and cannot be marked **done** while it is open (to do or in progress).
  - Starting lyrics while the melody is in progress is allowed: the chorus and verses of a song are often written before its bridge melody is found.
  - Skipping Lyrics, or moving it back to to do, is always allowed. Reopening Vocal melody later does not change Lyrics.
  - A song without a Vocal melody stage has no gate. A custom stage named "Lyrics" is not the Lyrics stage.
  - While Lyrics is open, its row shows the lock that applies: "start the vocal melody first" while the melody is to do, "done once the vocal melody is done" while it is in progress.
  — `Song::setStageStatus()`, `Song::lockOf()`, `LyricsBeforeVocalMelody`, `LyricsDoneBeforeVocalMelody`
- **G4** **Progress** = ⌊100 × (done + ½ × in progress) ÷ (stages − skipped)⌋.
  - A song with no stages is at 0 %.
  - A song whose stages are all skipped is at 100 %.
  - 100 % therefore means everything is done or skipped.
  — `SongProgress`
- **G5** The **current stage** is the first stage in progress, otherwise the first to do. There is none when the song is finished. — `Song::currentStage()`
- **G6** Stages can be added (custom title, 1–60 characters, at any position; a position past the end appends), renamed and removed.
  - Renaming a template stage to an empty title restores its default name; a custom stage always needs a title.
  - Removing a stage moves its file links to the song, keeping their kind, label and version (`FileLink::retarget()`, which re-checks F3); a stage link to a file the song already links is removed instead of duplicated.
  — `Song::addStage()`, `Song::renameStage()`, `Song::removeStage()`, `RemoveStageHandler`, `FileLink::retarget()`, `EmptyStageTitle`
- **G7** **Complete stages** marks every open stage done: Vocal melody first, then the others in position order, so G3 holds whatever order Louis dragged the stages into. It is meant for back-catalogue songs. — `Song::completeAllStages()`
- **G8** The default template lives in the code. Changing it only affects songs created afterwards. Keys are stable: they are stored in `stages.template_key` and used as i18n keys (`stages.<key>.title`, `stages.<key>.hint`); a key is never renamed, a new one is added instead. — `DefaultStageTemplate`, `StageKey`

## Song views

- A song summary names its **current stage** (G5) with its position and the number of stages, so lists say "Mixing, stage 12 of 13". — `SongViews` (`currentStage.position`, `stageCount`)
- **Ink**: a song title is printed as dark as the song is finished. Its ink is the progress (G4) divided by 100, from the muted colour and a light weight at 0 to full ink at 1. A finished song with a final master (S7) is printed heavier still ("final"). The meaning is always repeated in words beside the title (the stage line or a percentage). — `inkOf()` in `songs/ink.ts`, `InkedTitle`
- A release title on the shelf and in the sidebar takes the **release ink**: the mean ink of the songs on it, or full ink once the release is out (R3). — `releaseInk()`, `releaseInks()` in `songs/ink.ts`
- **Ink-in** is the app's one orchestrated motion. On a release's back cover, only the titles whose ink or final state changed since this viewer last saw them darken in place, top to bottom, staggered by 80 ms (600 ms at most in all) over 720 ms; a song that became final is then "pressed" to the heavier weight while its duration fades in and its disc fills (160 ms). A song never seen starts from ink 0, so the first visit inks the whole tracklist once; when nothing changed, nothing moves. Row heights are locked first so the list never jumps. Leaving the tab or the page, hiding the window or starting a drag applies the final values at once. With "Reduce motion" the values are set directly. What was seen is remembered per viewer in the browser storage (`injust.inkSeen.v1`, per song, so seeing a song on its single counts for the EP too); it is a display memory, not business data, and when the storage fails everything counts as seen. — `songs/inkSeen.ts`, `useInkIn`, `SleeveBack`, `TrackRow`

## Songs on screen

- The **Songs** page lists every song in a table: the inked title (a link), where it is now (the current stage, "Finished, final master", "Finished, no final master" as in W8, or "Shelved"), its progress, the releases it is on (a song carried by a single reads "Untitled EP, single"), and its needed-by day (red with "3 days late" under it when overdue). The lede counts the songs that are not shelved: "11 songs: 4 in progress, 6 ideas, 1 finished." — `SongsPage`, `songs/list.ts`
- The **filter** (All, Ideas, In progress, Finished, Shelved, each with its count) is kept in the address as `?state=`. **All** leaves shelved songs out (S5); Shelved lists only them. **Find a song** (`?q=`, focused by `/` or ⌘F) keeps the titles that contain the words typed, ignoring case, accents and the apostrophe style. With no match it offers "Add “…”", which opens Add song with that title. — `filterSongs()`, `matchesQuery()`, `songCounts()`
- **Ideas** alone shows, under each title, the take and the closeness in words (also in the row's accessible name) and the start of the notes on one line (200 characters, line breaks read as spaces), and filters by **My take** (any, the three values, No take yet; `?take=`) and **How close it feels** (any, the three values; `?close=`). The filters combine with each other and with Find a song, leave the counts alone, are dropped when another state is chosen, and an unknown value means any. With a filter set and nothing matching, the list says "No idea matches these filters." — `filterSongs()`, `parseTake()`, `parseCloseness()`
- The **default order** is: songs in progress, by needed-by day (none last) then progress, most advanced first; then ideas, newest first; then finished songs, newest first; then shelved songs. A click on Title, Progress or Needed by sorts by that column (Title A→Z first, Progress highest first, Needed by soonest first, songs without a day always last), a second click reverses it and a third goes back to the default order (`?sort=`). — `defaultOrder()`, `sortSongs()`, `nextSort()`
- A row is one link: a click or Enter opens the song, ↑/↓ move between rows, `n` adds a song. Right-click opens the native menu: Open song, Add to a release…, Make a single… (K13, only while the song is on no single), Show song folder in Finder (when a folder is linked), each other value of My take and How close it feels and a way to clear the one that is set (S9), Shelve or Unshelve song, Delete song… (confirmed; S6). Below 52rem of width the rows take two lines ("Mixing, 88%, needed Fri 9 Jul") without column headings. With no song at all the page offers Import song folders (on the Library page) and Add song. — `SongsPage`, `useSongActions`, `AddToReleaseDialog`, `MakeSingleDialog`

## The song page

- The header is the song's **inked title**, which eases to its new ink in 240 ms when a stage changes, then a **status line**: "Mixing, stage 12 of 13, 88%." and, when a release waits for it, "Needed Fri 9 Jul for Untitled EP." (red with the days late when overdue; X3); a finished song says "Finished, final master 2." or "Finished, no final master yet."; a shelved one "Shelved." with a banner offering Unshelve. — `SongPage`, `SongFacts`, `songStatus()` in `songs/stages.ts`
- The **facts** (Tempo, Key, Tuning, Duration, ISRC; S2) each open **Song details** on that field: tempo is a number field (20–400), the key a search among the 24 keys or No key, the tuning a search among common tunings that also takes any text (40 characters at most), the duration is typed as m:ss, the ISRC is upper-cased and its spaces and hyphens dropped. Every field is sent together (`edit-song`), and each refusal shows under its field. When the duration is empty and the final master plays here, the duration fact offers "Use 4:12 from master 2", read from the file. — `SongEditor`, `songs/traits.ts`, `useMediaDuration`
- **My take** and **How close it feels** (S9) are two selects under the title, saying "No take yet" and "Not set" when empty. — `SongFacts`
- The **release line** names each release the song is on, as links ("On Untitled EP and the single Life’s So Fucked Up."), or "Not on a release yet." with Add to a release…, which searches the releases the song is not on yet (K rules refuse what does not fit, under the field). — `SongFacts`, `AddToReleaseDialog`
- Under the facts, **Release info** and **Credits** read as sentences, each with its editor, and a **Lyrics** section follows the stages ([sheet.md](sheet.md), U3–U9). — `SongReleaseInfo`, `SongLyrics`
- The **stages** (G1–G8) are numbered rows: the box ticks done ↔ to do, the current stage is set in bold, and each row says "Done Fri 3 Feb", "Now", or "Skipped", with "2 files" when files are linked to it (a click shows only those files). Mixing and Mastering add their needed-by sentence, and a locked Lyrics stage (G3) explains its lock under its name; if a command is still refused, the reason shows under the row. The **Mastering** row sums up the masters: "No master yet", "2 masters, none final" with "Mark master 3 as final" (the highest version, S7), "Final master 2" circled, or "Final master missing" with Locate…. Keys on a focused row: Space done ↔ to do, `p` in progress, `s` skip ↔ reopen, Enter or `r` rename in place, `l` link files, ⌫ remove, ⌥↑/⌥↓ move, ↑/↓ go to the next row. The row menu (also on right-click) offers the same actions. — `StageList`, `StageRow`, `stageMeta()`, `masterSummary()` in `songs/stages.ts`
- **Edit stages** shows a grip on each row (drag to reorder, one `reorder-stages`; a refused order is put back), turns the names into fields (Enter or leaving the field renames; an empty name gives a template stage its default name back, G6) and adds a field to add a stage at the end. **Removing** a stage confirms how many of its files move to the song (G6); a custom stage without files can be put back with Undo (same name, place, status and notes, in one `add-stage`). — `useSongStages`
- Once the heading scrolls away, the title strip shows the song's title inked like the heading (`InkedTitle`, through `useCompactTitle`). The title strip offers **Link files** (⌘L) and a menu: Edit details…, Add to a release…, Make a single… (K13, only while the song is on no single), Edit release info…, Edit credits…, Mark as declared to SACEM…, Link a Logic project…, Link a folder…, Complete all stages… (G7, confirmed; only while the song is not finished), Shelve or Unshelve song, and Delete song… (S6, confirmed). The song's **notes** sit under the stages and are saved when the field loses focus. Above 60rem of width stages and notes take a 26rem column beside the files; below, everything follows in one column. — `SongPage`, `SongNotes`

## Stage template

Order follows Louis's own words ("ideaing, arrangement, guitar tracking, drums programming") and his 2023 prototype's checkpoints (pre drums, pre vocals): the guitars are tracked against the demo drums, the final drums are programmed after them, and the bass locks to the final drums. The French column writes the no-break space before `: ;` as a normal space.

| # | Key | EN title | FR title | EN hint | FR hint |
|---|---|---|---|---|---|
| 1 | `ideation` | Ideation | Idée | Riff, voice memo or concept: the seed of the song. | Riff, mémo vocal ou concept : la graine du morceau. |
| 2 | `composition` | Composition | Composition | Structure, chords and instrumental melodies. | Structure, accords et mélodies instrumentales. |
| 3 | `arrangement` | Arrangement | Arrangement | Who plays what, where the song breathes and where it hits. | Qui joue quoi, où le morceau respire et où il frappe. |
| 4 | `vocal_melody` | Vocal melody | Mélodie vocale | Validate the topline before finishing the lyrics. | Valide la mélodie avant de finir les paroles. |
| 5 | `lyrics` | Lyrics | Paroles | Starts once the vocal melody is under way; done only after it. | Commence une fois la mélodie vocale entamée ; finie seulement après elle. |
| 6 | `preproduction` | Pre-production | Pré-production | Full demo in Logic with placeholder drums and scratch vocals; tempo, key and tuning locked. | Démo complète dans Logic avec batterie provisoire et voix témoin ; tempo, tonalité et accordage figés. |
| 7 | `guitar_tracking` | Guitar tracking | Enregistrement guitares | Rhythm and lead takes. Keep the DI so the Neural DSP tone can change until the mix. Film the session on a tripod: it is where the behind-the-scenes clips come from. | Rythmiques et leads. Garde la DI pour pouvoir changer le son Neural DSP jusqu’au mix. Filme la session sur un trépied : c’est de là que viennent les clips de coulisses. |
| 8 | `drums_programming` | Drums programming | Programmation batterie | Final drum programming and sounds, once the guitars are tracked; replaces the demo drums. | Programmation et sons de batterie définitifs, une fois les guitares enregistrées ; remplace la batterie de la démo. |
| 9 | `bass_tracking` | Bass tracking | Enregistrement basse | Bass takes locked to the drums. Film the session on a tripod: it is where the behind-the-scenes clips come from. | Prises de basse calées sur la batterie. Filme la session sur un trépied : c’est de là que viennent les clips de coulisses. |
| 10 | `vocal_tracking` | Vocal tracking | Enregistrement voix | Lead and backing, clean and screamed. Film the session on a tripod: it is where the behind-the-scenes clips come from. | Lead et chœurs, chant clair et saturé. Filme la session sur un trépied : c’est de là que viennent les clips de coulisses. |
| 11 | `editing` | Editing | Édition | Tightening guitars and bass, vocal comping and tuning, cleanup. | Calage des guitares et de la basse, comping et justesse des voix, nettoyage. |
| 12 | `mixing` | Mixing | Mixage | Mix in Logic Pro. In progress while you revise; done when the mix is approved and sent. Bounce every version you send. | Mixe dans Logic Pro. En cours tant que tu révises ; fait quand le mix est validé et envoyé. Exporte chaque version envoyée. |
| 13 | `mastering` | Mastering | Mastering | Delegated. In progress means sent to the engineer; done means the approved master is linked. Ask for 24-bit WAV; Spotify’s reference is −14 LUFS integrated with a true peak under −1 dBTP (−2 dBTP for a louder master). | Délégué. En cours = envoyé à l’ingé ; fait = master validé et lié. Demande du WAV 24 bits ; la référence de Spotify est −14 LUFS intégrés avec un true peak sous −1 dBTP (−2 dBTP pour un master plus fort). |

- The Lyrics gate (G3) references `vocal_melody` and `lyrics`. The production gates of the release plan reference `mixing` and `mastering`.
- The Mixing and Mastering hints define "in progress": it is the only signal the gates read, so for Mastering it must mean "out of Louis's hands".
- `docs/business/songs.md` and the code are checked against each other by `tests/unit/Docs/TemplatesDoc.test.ts`.
