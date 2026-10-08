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
  - **Released** is a separate flag: the song is on an out release (D ≤ today).
  — `SongStates`, `SongViews`
- **S5** **Shelving** hides a song from the default lists. It is refused while the song is on a release that is not out (an unscheduled release counts as not out). Unshelving is always allowed, and adding the song to a release unshelves it (K4). Shelving or unshelving twice changes nothing. — `Song::shelve()`, `ShelveSongHandler`, `SongOnUpcomingRelease`
- **S6** **Deleting a song** removes it from every tracklist, **singles included**, and renumbers them, then deletes its stages and links (**never the files**). A single left without tracks keeps its parent and shows W4. This bypasses K5 and K12 on purpose. — `DeleteSongHandler`, `Release::removeTrack()`, FKs `ON DELETE CASCADE`
- **S7** The **final master** is a link of kind master attached to the song. Choosing another link (another kind, a stage's link, another song's link) is refused, and unlinking it clears the choice. When none is chosen, the UI suggests the highest version. — `Song::chooseFinalMaster()`, `ChooseFinalMasterHandler`, `FinalMasterNotOfSong`, FK `songs.final_master_link_id ON DELETE SET NULL`
- **S8** **Master versions** are parsed from the file name when the link is created ("Mastering03" → 3, "Master02" → 2, "Mix 7" → 7) and can be edited. Masters are listed by version (highest first; none last), then by date added (newest first). — `MasterVersion`, `SongViews`, `FileLinkViews`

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
  - Removing a stage moves its file links to the song (a file the song already links is not duplicated).
  — `Song::addStage()`, `Song::renameStage()`, `Song::removeStage()`, `RemoveStageHandler`, `EmptyStageTitle`
- **G7** **Complete stages** marks every open stage done: Vocal melody first, then the others in position order, so G3 holds whatever order Louis dragged the stages into. It is meant for back-catalogue songs. — `Song::completeAllStages()`
- **G8** The default template lives in the code. Changing it only affects songs created afterwards. Keys are stable: they are stored in `stages.template_key` and used as i18n keys (`stages.<key>.title`, `stages.<key>.hint`); a key is never renamed, a new one is added instead. — `DefaultStageTemplate`, `StageKey`

## Song views

- A song summary names its **current stage** (G5) with its position and the number of stages, so lists say "Mixing, stage 12 of 13". — `SongViews` (`currentStage.position`, `stageCount`)
- **Ink**: a song title is printed as dark as the song is finished. Its ink is the progress (G4) divided by 100, from the muted colour and a light weight at 0 to full ink at 1. A finished song with a final master (S7) is printed heavier still ("final"). The meaning is always repeated in words beside the title (the stage line or a percentage). — `inkOf()` in `songs/ink.ts`, `InkedTitle`
- A release title on the shelf and in the sidebar takes the **release ink**: the mean ink of the songs on it, or full ink once the release is out (R3). — `releaseInk()`, `releaseInks()` in `songs/ink.ts`
- **Ink-in** is the app's one orchestrated motion. On a release's back cover, only the titles whose ink or final state changed since this viewer last saw them darken in place, top to bottom, staggered by 80 ms (600 ms at most in all) over 720 ms; a song that became final is then "pressed" to the heavier weight while its duration fades in and its disc fills (160 ms). A song never seen starts from ink 0, so the first visit inks the whole tracklist once; when nothing changed, nothing moves. Row heights are locked first so the list never jumps. Leaving the tab or the page, hiding the window or starting a drag applies the final values at once. With "Reduce motion" the values are set directly. What was seen is remembered per viewer in the browser storage (`injust.inkSeen.v1`, per song, so seeing a song on its single counts for the EP too); it is a display memory, not business data, and when the storage fails everything counts as seen. — `songs/inkSeen.ts`, `useInkIn`, `SleeveBack`, `TrackRow`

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
| 7 | `guitar_tracking` | Guitar tracking | Enregistrement guitares | Rhythm and lead takes. Keep the DI so the Neural DSP tone can change until the mix. | Rythmiques et leads. Garde la DI pour pouvoir changer le son Neural DSP jusqu’au mix. |
| 8 | `drums_programming` | Drums programming | Programmation batterie | Final drum programming and sounds, once the guitars are tracked; replaces the demo drums. | Programmation et sons de batterie définitifs, une fois les guitares enregistrées ; remplace la batterie de la démo. |
| 9 | `bass_tracking` | Bass tracking | Enregistrement basse | Bass takes locked to the drums. | Prises de basse calées sur la batterie. |
| 10 | `vocal_tracking` | Vocal tracking | Enregistrement voix | Lead and backing, clean and screamed. | Lead et chœurs, chant clair et saturé. |
| 11 | `editing` | Editing | Édition | Tightening guitars and bass, vocal comping and tuning, cleanup. | Calage des guitares et de la basse, comping et justesse des voix, nettoyage. |
| 12 | `mixing` | Mixing | Mixage | Mix in Logic Pro. In progress while you revise; done when the mix is approved and sent. Bounce every version you send. | Mixe dans Logic Pro. En cours tant que tu révises ; fait quand le mix est validé et envoyé. Exporte chaque version envoyée. |
| 13 | `mastering` | Mastering | Mastering | Delegated. In progress means sent to the engineer; done means the approved master is linked. Ask for 24-bit WAV; Spotify’s reference is −14 LUFS integrated with a true peak under −1 dBTP (−2 dBTP for a louder master). | Délégué. En cours = envoyé à l’ingé ; fait = master validé et lié. Demande du WAV 24 bits ; la référence de Spotify est −14 LUFS intégrés avec un true peak sous −1 dBTP (−2 dBTP pour un master plus fort). |

- The Lyrics gate (G3) references `vocal_melody` and `lyrics`. The production gates of the release plan reference `mixing` and `mastering`.
- The Mixing and Mastering hints define "in progress": it is the only signal the gates read, so for Mastering it must mean "out of Louis's hands".
- `docs/business/songs.md` and the code are checked against each other by `tests/unit/Docs/TemplatesDoc.test.ts`.
