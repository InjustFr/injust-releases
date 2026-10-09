# Plan

> D is the release date. Offsets are days relative to D (negative = before). Days are in the computer's time zone.

- **P1** Creating a release **launches its plan**: with a D before today (back catalogue) the plan is empty and the release is celebrated (R8); otherwise the plan is generated from the template of its type (see the tables below), even without D. Promoting a single (K7) follows the same rule. — `ReleaseLaunch`, `Plan::generate()`, `CreateReleaseHandler`, `PromoteTrackToSingleHandler`, `PlanTemplates`
- **P2** A step's **deadline** = its pinned day if pinned, else D + offset. An unpinned step has no deadline without D; a pinned step keeps its day (a booked photo shoot is real). — `Plan::deadlineOf()`, `PlanStep::deadline()`
- **P3** **Rescheduling D** moves every unpinned step and keeps its offset (template or custom). Done and skipped steps keep their status. Pinned steps do not move. — `Plan::deadlineOf()` (deadlines are derived, never stored)
- **P4** **Moving a step** to a day sets its offset to (day − D) and marks it **moved**. It needs D, and moving a pinned step unpins it. **Pinning** fixes a day instead, with or without D, and also marks the step moved. **Unpinning** keeps the step on its day when D is set (the offset becomes day − D), so it moves with D from there; without D the step goes back to its offset. An offset stays within −730..365 days.
  — `Plan::moveStep()`, `Plan::pinStep()`, `PlanStep::unpinned()`, `PlanNeedsReleaseDate`, `OffsetOutOfRange`
- **P5** **Changing the release type** reconciles the plan with the new template:
  - custom steps, and template steps that Louis touched (started, done, skipped, moved, pinned, retitled, annotated or with files), are kept;
  - untouched template steps (to do, never moved, no title, notes or linked files) whose key is not in the new template are removed, so a type change never drops a file link;
  - keys present in both take the new offset and phase unless moved;
  - missing keys are added.
  - An empty plan (back catalogue, P1) stays empty.
  — `Plan::reconcile()`, `PlanStep::isUntouched()`, `ChangeReleaseTypeHandler`
- **P6** Template steps cannot be deleted, only skipped. Custom steps can be deleted, with their file links (**never the files**). — `Plan::deleteStep()`, `TemplateStepNotDeletable`, FK `file_links.plan_step_id ON DELETE CASCADE`
- **P7** **Restore template steps** adds the template keys missing from the plan, at their template offset, and changes nothing else. Keys named in its **skip** list are added **skipped** (with `completedAt`), the others to do; keys in the list that are not missing are ignored. Running it twice adds nothing. On an empty back-catalogue plan (P1) it generates the whole template. — `Plan::restoreTemplateSteps(template, skip, now)`, `RestoreTemplateStepsHandler`
- **P8** Steps use the same four statuses as stages (G1, without G3): done or skipped records `completedAt`, reopening clears it. — `Plan::setStepStatus()`, `PlanStep::withStatus()`
- **P9** Steps are ordered by deadline (none last), then offset, then position, then id. — `Plan::ordered()`
- **P10** A **custom step** has a title (1–120 characters after trimming), a phase, and an offset (−730..365) or a deadline. A deadline needs D and is stored as its offset from D. Custom steps come after the template steps in position order (positions from 38): when the catalogue grew from 29 to 38 steps, `0002_custom_steps_after_new_template_steps.sql` moved every custom step created before that up by 9 positions. — `Plan::addStep()`, `Plan::addStepOn()`, `AddPlanStepHandler`, `EmptyStepTitle`, `OffsetOutOfRange`, `PlanNeedsReleaseDate`
- **P11** A template step's title can be overridden. Clearing it restores the template title. A custom step always keeps a title. Any step takes notes (up to 2000 characters). — `Plan::editStep()`, `PlanStep::edited()`, `EmptyStepTitle`
- **P12** **Catch up** closes, in one action, every open step of a release that is not gated and whose deadline is before today, as **done** or **skipped** (Louis chooses). Gated steps, steps due today or later and steps without a deadline are untouched. The release page offers it when 3 or more steps are overdue, which is typical when a release already in progress is entered. — `Plan::catchUp()`, `CatchUpPlanHandler`
- **P13** Once a release's **DistroKid upload step is done**, rescheduling D, changing the type and editing the tracklist show a notice: DistroKid already holds the old data, so edit the release there (a re-upload starts delivery over and may cost the pitch); the pre-save, Canvas and cover reveal also carry the old date. Nothing is blocked. — `ReleaseViews` (`deliveredToDistributor`)
- **P14** **New template steps.** A plan that is **not empty** and lacks keys of its type's current template shows a notice on its Plan tab ("The plan template has 10 new steps: shoots, clips and release-week checks."). Its dialog lists each missing step with its offset and deadline, in deadline order; steps due today or later (or without a deadline) start ticked, steps already past start unticked. Confirming adds every missing key: ticked ones to do, unticked ones skipped (P7). Steps already in the plan are never changed, and the notice then disappears. No migration inserts these steps: plans of releases already out would get overdue rows, and Louis decides. — `Plan::newTemplateSteps()`, `PlanViews` (`PlanView.templateUpdate`), `TemplateUpdateBanner`, `TemplateUpdateDialog`, `plan/templateUpdate.ts`
- **P15** **Posting steps are posts.** Cover revealed, Tracklist revealed, Snippet posted and Clip or live video posted, when they have a deadline and the release has at least one track, are also videos in the publishing plan (V5) of the release's focus song. The step and its video are one item: its status, title, notes and day are the step's, it is never a post record, and the step row names its video (or says why it has none: no track, no date). — `StepPosts`, `PlanViews` (`PlanStepView.video`, `videoMissing`), `AgendaViews`

## Shoots

- **H1** Each template plans **three shoots**: the photo shoot (single D−35, EP D−84, album D−98) and the video shoot (D−35, D−35, D−49) before release, and the post-release shoot (D+14); the shot list is due a week before the video shoot (D−42, D−42, D−56). They are ordinary steps: dated, moved, fixed on a day, skipped, reopened, annotated and late like any other (P4, P6, P8, P11). A shoot step takes the footage folder and the video files (F3, F4). — `StepCatalogue`, `TemplateOffsets`, `SHOOT_KEYS`
- **H2** An open, dated shoot row (`photo_shoot`, `video_shoot`, `post_release_shoot`) names the other shoot steps of its **family** whose deadline is within **3 days** of its own: an open one can share the session ("one session can cover both"); a done one may already have covered it ("if that session covered this one, tick it too"). The family of a single is its parent and the parent's other singles; of an EP or album, its singles. Skipped shoots are ignored. — `ShootNotes`, `PlanViews` (`PlanStepView.shoot`), `plan/gateNote.ts`
- **H3** An open EP or album **video shoot** row lists its tracks whose song has no done `video_shoot` on any release: the songs still to film ("Every song already has its video shoot." when none). — `ShootNotes`

The defaults make shoot days fall together: a standalone single shoots photo and video on D−35, in one session; an EP's lead single (EP D−49) shoots at its own D−35 = EP D−84 (the EP's photo shoot), and its post-release shoot (single D+14) = EP D−35 (the EP's video shoot). The video shoot comes after the master, so playthroughs match the final audio, and before the cover reveal.

## Dates

- **D1** "Today" is the computer's current date in its time zone, as the app process sees it; a change of the system time zone applies after a restart. The window checks the date every minute and, when the day changes (the app left open across midnight), refreshes every view it follows, so overdue states, countdowns and the today rule move on without a focus change. — `Today`, `SystemClock`, `watchDayChange()` (`dates/rollover.ts`), `useDates`
- **D2** A step is **overdue** when it is open (to do or in progress) and its deadline is before today. Done or skipped steps, and steps without a deadline, are never overdue. Pinned steps of an unscheduled release can be overdue. Gated steps are judged on their effective status (X2). A deadline that is today is not overdue, whatever the hour. — `Deadlines`, `PlanViews`
- **D3** **What's next** lists every open step that has a deadline, of every release (out or not, scheduled or not, pinned steps included), and every open Mixing or Mastering stage at its needed-by day (X3), grouped into:
  - **overdue** (before today);
  - **this week** (today to the coming Friday; a Friday ends its own week);
  - **next week** (the following Saturday to Friday);
  - **later** (up to today + 56 days);
  - **beyond** (counted, not listed).

  This week and next week also list the **open posts** of those days that are not posting steps (V11); later, beyond and overdue stay deadlines only, and missed posts are never listed (V10). A posting step is listed once, as a step, with its video.

  Items are ordered by deadline, then release (by D, none last, then creation), then song stages before steps, then posts in plan order (V12); steps then follow P9, and song stages their track position, Mixing before Mastering. The page also shows the next release (the earliest one not out with a D), the releases without D, the release-day announcement (R8) and up to **6 songs** with an open needed-by day (earliest day first, then the most advanced song).
  — `ShowNextHandler`, `AgendaViews`, `AgendaWindow`
- **D4** Weeks **end on Friday**, the release day: on What's next, this week runs to the coming Friday and next week from the Saturday after it to the following Friday. — `Day::fridayOnOrAfter()`, `AgendaWindow`
- **D5** A step is **due soon** when it is open and its deadline is from today to today + 7. — `Deadlines`, `PlanViews`

## What's next on screen

- The **lede** is one sentence: today's date, then the late deadlines ("2 deadlines are late."), then the deadlines due by Friday ("3 are due by Friday.", or "Nothing else is due this week." when only late ones remain). A quiet week names the first deadline to come; "Nothing is dated yet." when no step or stage has a deadline; "Nothing here yet." on a first run (no release and no song). — `agenda/nextLede.ts`
- **Late** items sit above the **today rule**, as on the plan. This week and next week each close on a Friday rule (D4) and say "Nothing due." when empty. Later items (up to today + 56 days) are folded behind "Show 14 more, until Thu 26 Aug" and, unfolded, grouped into weeks that end on a Friday. Beyond items are only counted. Releases without D are listed after them with **Set release date**. — `NextPage`, `groupByFriday()` in `agenda/weeks.ts`
- A **gated step** (X1) lists, nested under it, the open Mixing or Mastering stages of the same release that are due the same day in the same group, with the gate's count ("Untitled EP. 1 of 5 mixed."). Other stage items are rows of their own ("Mixing for Untitled EP"). — `agendaRows()` in `agenda/rows.ts`
- **Ticking** an item marks it done (`set-step-status` or `set-stage-status`). The row stays in place, muted, until the page is left, and the toast offers **Undo**, which restores the previous status. A gated step cannot be ticked (X2). — `agenda/ticked.ts`, `NextPage`
- **In the studio** lists the songs with an open needed-by day (D3, up to 6), then the other songs in progress, most advanced first, 8 at most. Each row gives the current stage, its position, and the needed-by day, in red with the days late when overdue. The last line counts the ideas. — `studioSongs()` in `agenda/studio.ts`, `StudioList`

## The plan on screen

- The Plan tab draws the plan as **weeks that close on D's weekday**, a Friday when D is one (D4): week *k* holds the steps due between D + 7(*k* − 1) + 1 and D + 7*k*, so D closes week 0 and D + 1 opens week 1. A pinned step goes in the week of its day; without D the steps are grouped by their offset. Every week from the first step to the last is drawn, week 0 included, and an empty week is a thin row with only its gutter. — `planLayout()`, `weekOf()` in `plan/weeks.ts`, `ReleasePlan`, `PlanWeek`
- The **gutter** gives each week the offset of its last day ("D−70", "J−70" in French) and that day ("Fri 9 Jul") when D is set. A heavy rule closes each week. Week 0 ends with the **release-day row**, the one inverse row: "Out. Friday 17 September 2027" ("Out today." on the day, "Release day" without D) with the steps due on D; the week's earlier steps sit above it with a blank gutter and their own day. — `PlanGutter`, `PlanWeek`
- The **today rule** sits inside the week holding today, between the steps due before today and the others (before the first week or after the last when today is outside the plan), and reads "Today, Thu 1 Jul. Next: Final mixes approved, Fri 9 Jul." (the next open step from today, or the first late one), or "Every step is closed." There is no today rule without D. — `nextOpenStep()`, `TodayRule`
- Consecutive weeks that ended before today and whose steps are all done or skipped **collapse** into "2 weeks, all done." with Show; once every step is closed, all weeks collapse under "All 28 steps are closed." What collapses is decided when the plan opens (or when D changes): ticking the last step of a past week keeps it in place, muted, until the plan is opened again. — `collapsedWeeks()`, `keepCollapsed()`, `CollapsedWeeks`
- The tab opens on the step named in the address (`#step-<id>`, from What's next), scrolled into view, focused and marked (selected fill and an inset ink outline) until it loses focus, so a jump by mouse shows where it landed; else the week of the first late step, else the week holding today. The intro says "Counted back from release day. Each heavy rule closes a week." in Weeks. **Phases** (`?plan=phases`) lists the same rows under the phase names, each with its own offset and date, and its intro says "Grouped by phase, each step with its offset from release day.", since it has no Friday rules. Without D the tab says so with Set release date; a back-catalogue release (out, empty plan, P1) says it has no plan and offers Restore template steps. When 3 or more steps are late, the **catch-up** banner (P12) asks for a confirmation before closing them done or skipped. When the template has steps the plan lacks, the **new steps** banner (P14) opens the dialog "Add the new steps", whose rows are ticked (to do) or unticked (skipped), past ones unticked; a click on a title shows its hint, and the toast says "Added 10 steps to the plan, 7 of them to do.". — `ReleasePlan`, `CatchUpBanner`, `TemplateUpdateBanner`, `TemplateUpdateDialog`
- A **step row** shows its checkbox (dashed and inert for a gate, red when late), its title (a click or Enter opens the editor), one computed note (below) or its own notes, its files as chips, and at the right its day when it is not the week's last day, "6 days late", "today", "tomorrow" or "Done Thu 10 Jun", the gate's count ("1 of 5 mixed"), a pin for a fixed date and "Moved" with the template day. Keys on a focused row: Space done ↔ to do (not on gates), `p` in progress, `s` skip ↔ reopen, Enter or `r` edit, `l` link files, ⌫ delete a custom step, ↑/↓ move between rows. The menu (also on right-click) offers Edit step…, Mark as in progress, Skip or Reopen step, Link files…, Move to another day… (with D), Fix this date or Let it move with the release, and Delete step… for custom steps (P6), which confirms and offers Undo (the step is added again with its title, phase, offset, fixed day, notes and status, but not its links, in one `add-plan-step` so it is one change). Files dropped on a row link to that step. — `PlanStepRow`, `useReleasePage`
- **Add a step** (or `n`) asks for a title, a phase (Promotion by default) and either a number of weeks from release day (16 before to 8 after, dated when D is set) or a date. A date is stored as an offset when D is set, and "Keep this date if the release moves" pins it; without D the step is pinned on that date. **Edit step** changes the title (empty restores a template title, P11) and the notes, shows the template hint, the due day with its offset, Move and Fix, and the step's files. **Move to another day** sets the deadline (P4). — `AddStepDialog`, `EditStepDialog`, `MoveStepDialog`, `plan/offsets.ts`

## Production gates

The plan of a release watches the stages of its songs and its singles.

- **X1** The template steps **Final mixes approved** and **Masters delivered** are **gates** on the stages Mixing and Mastering.
  - A gate is satisfied when every track's song has that stage done or skipped; a song without that stage counts as satisfied.
  - A release with no tracks never satisfies a gate.
  — `GateEvaluator`, `StepCatalogue`
- **X2** A gated step is **done** when its gate is satisfied. It cannot be completed or started by hand (`GatedStepIsAutomatic`); it can only be skipped or reopened, so its stored status is to do or skipped, and a skipped gated step stays skipped. — `Plan::setStepStatus()`, `PlanStep::effectiveStatus()`, `PlanViews`
- **X3** **Needed by**: each song's Mixing and Mastering stages take the **earliest** deadline among the gated steps (Final mixes approved, Masters delivered) of the releases that list the song and are **not out**.
  - Gated steps that are skipped are ignored. Pinned gated steps count with their pinned day; unpinned ones of a release without D have no day.
  - On the same day, the release that comes out first wins.
  - The stage becomes **overdue** when it is still open after that day. A song's needed-by day is that of its first open gated stage.
  — `NeededBy`, `SongViews`, `AgendaViews`
- **X4** **Single slots** on EP and album plans:
  - **Lead single out** (rank 1: EP D−49, album D−63) and **Second single out** (rank 2: album D−35) are satisfied when the release has at least *rank* singles that are out.
  - Only singles with a D fill slots: the *rank*-th scheduled single by date fills slot *rank*. Unscheduled singles fill no slot and are ignored by W5, W6, W7 and K7.
  - A third single is outside the slots and gets K7's fallback date.
  — `GateEvaluator`, `Plan::slotSteps()`, `SingleAfterSlotCheck`, `SingleSchedule`
- **X5** The **waterfall** follows from X3: a song released as a single first gets the single's earlier mix and master deadlines, and the album's later ones no longer matter for it until the single is out. — `NeededBy`

## Notes on plan rows

Each plan row shows one computed note instead of its hint, built from the release view:
- a stage gate names the songs it still waits for ("She Needs Help and Song 5 aren't mixed yet.") and counts them ("1 of 5 mixed"); without tracks it asks for songs first;
- a single slot names the single that fills it, or offers to mark a track as single;
- **Spotify editorial pitch sent** lists the songs that can still be pitched: those on no other release that is out by the pitch step's deadline (`pitchCandidates`, `PitchCandidates`);
- **Metadata and credits ready** and **Uploaded to DistroKid** list each song already out on another release, with its ISRC to reuse or a request to record it (`reusedIsrcs`, W10);
- an open shoot row names the shoots of its family within 3 days (H2: "Same day as Life’s So Fucked Up’s Video shoot done: one session can cover both." or "… was done on Sat 26 Jun: if that session covered this one, tick it too."), and an EP or album video shoot lists the songs still to film (H3).

— `ReleaseViews`, `GateEvaluator`, `src/renderer/vue/plan/gateNote.ts`

## Phases

| Key | EN | FR |
|---|---|---|
| `production` | Production | Production |
| `visuals` | Visuals | Visuels |
| `distribution` | Distribution | Distribution |
| `pitching` | Pitching | Démarchage |
| `promotion` | Promotion | Promotion |
| `release` | Release week | Semaine de sortie |
| `review` | Review | Bilan |

## Step catalogue

Position = row order. A step's phase and gate come from this catalogue; its offset comes from the template of the release type. Keys are stable: they are stored in `plan_steps.template_key` and used as i18n keys (`steps.<key>.title`, `steps.<key>.hint`); a key is never renamed, a new one is added instead. The French columns write the no-break space before `: ; ? !` as a normal space.

- SubmitHub is deliberately absent.
- Distribution is placed **before** the Spotify pitch: a pitch is made from Spotify for Artists > Music > Upcoming, which shows a release only once the distributor has delivered it.
- Spotify takes **one pitch at a time** and **only for a song that is not out yet**. The plan, W6 and `pitchCandidates` encode it.
- **Choosing the release date needs DistroKid Musician Plus or Ultimate.** The `distribution_submitted` hint says so.

| # | Key | Phase | Gate | EN title | FR title | EN hint | FR hint |
|---|---|---|---|---|---|---|---|
| 1 | `mix_approved` | production | stage `mixing` | Final mixes approved | Mixes finaux validés | Every track’s Mixing stage is done or skipped. Send the mixes and the instrumentals to the mastering engineer in one batch, with references. Book the slot early. | L’étape Mixage de chaque titre est faite ou ignorée. Envoie les mixes et les instrumentales à l’ingé mastering en un seul lot, avec les références. Réserve le créneau tôt. |
| 2 | `master_delivered` | production | stage `mastering` | Masters delivered | Masters livrés | Every track’s Mastering stage is done. Ask for 24-bit WAV. Spotify plays at −14 LUFS and lowers louder masters; a master louder than that needs a true peak under −2 dBTP (−1 dBTP otherwise). A song already out keeps its single master: a new master means a new ISRC. Send that master as the reference for the other tracks. Choose each master as the song’s final master. | L’étape Mastering de chaque titre est faite. Demande du WAV 24 bits. Spotify joue à −14 LUFS et baisse les masters plus forts ; un master plus fort demande un true peak sous −2 dBTP (−1 dBTP sinon). Un titre déjà sorti garde le master de son single : un nouveau master impose un nouvel ISRC. Envoie ce master comme référence pour les autres titres. Choisis chaque master comme master final du titre. |
| 3 | `instrumental_bounced` | production | — | Instrumental versions bounced | Versions instrumentales exportées | Bounce them with the final mix and send them to the mastering engineer in the same batch. For sync licensing, live shows and short videos. | Exporte-les avec le mix final et envoie-les à l’ingé mastering dans le même lot. Pour la synchro, le live et les vidéos courtes. |
| 4 | `visual_brief` | visuals | — | Visual brief written | Brief visuel rédigé | Mood, colours and references for the cover and posts: dark, honest, cinematic. For an EP or album, write it before the lead single’s cover. | Ambiance, couleurs et références pour la pochette et les posts : sombre, sincère, cinématographique. Pour un EP ou un album, rédige-le avant la pochette du premier single. |
| 5 | `photo_shoot` | visuals | — | Photo shoot done | Séance photo faite | Press, profile and social photos, from the visual brief: vertical and horizontal, close and full length, with and without guitar or bass, the setup and gear, details (hands, strings, pedals, screen), frames with empty space for text, colour and black and white, readable as a thumbnail. Two or three looks. If the cover is a photo, shoot before the artwork. | Photos pour la presse, les profils et les réseaux, d’après le brief visuel : en vertical et en horizontal, serrées et en pied, avec et sans guitare ou basse, le setup et le matos, des détails (mains, cordes, pédales, écran), des cadrages avec de la place pour du texte, en couleur et en noir et blanc, lisibles en miniature. Deux ou trois tenues. Si la pochette est une photo, fais la séance avant la pochette. |
| 6 | `artwork_ready` | visuals | — | Cover artwork ready | Pochette prête | 3000 × 3000 px, JPG or PNG, RGB. No URLs, handles or promotional text, and readable as a thumbnail. | 3000 × 3000 px, JPG ou PNG, RVB. Ni URL, ni pseudo, ni texte promotionnel, et lisible en miniature. |
| 7 | `lead_single_out` | promotion | single rank 1 | Lead single out | Premier single sorti | Release the lead single six to eight weeks before. Pick the song that best represents the EP; the song you pitch for the EP must be another one, still unreleased. | Sors le premier single six à huit semaines avant. Choisis le titre qui représente le mieux l’EP ; celui que tu pitches pour l’EP doit être un autre, pas encore sorti. |
| 8 | `second_single_out` | promotion | single rank 2 | Second single out | Deuxième single sorti | About four weeks after the lead single, so that each one can be pitched. | Environ quatre semaines après le premier single, pour que chacun puisse être pitché. |
| 9 | `metadata_ready` | distribution | — | Metadata and credits ready | Métadonnées et crédits prêts | Titles, songwriter credits, genre, language, lyrics and the explicit flag (a profane title counts). Leave ISRC and UPC empty for new songs: DistroKid generates them. For a song already out, use the same title, artists, credits and audio as its first release. Fix the track order now. | Titres, crédits d’auteur, genre, langue, paroles et mention explicite (un titre grossier compte). Laisse l’ISRC et l’UPC vides pour les nouveaux titres : DistroKid les génère. Pour un titre déjà sorti, reprends les mêmes titre, artistes, crédits et audio que sa première sortie. Fige l’ordre des titres maintenant. |
| 10 | `distribution_submitted` | distribution | — | Uploaded to DistroKid | Envoyé sur DistroKid | Upload five weeks before for a single, six for an EP, seven for an album: the release must show under Music > Upcoming in Spotify for Artists (about three days after delivery) before you can pitch it. Choosing the release date needs DistroKid Musician Plus or Ultimate. Afterwards copy every ISRC and the UPC into the app. For a song already out, enter its existing ISRC and keep the single live. Decide on YouTube Money (Content ID) now: if you turn it on, whitelist your own channel. | Envoie cinq semaines avant pour un single, six pour un EP, sept pour un album : la sortie doit apparaître dans Music > Upcoming de Spotify for Artists (environ trois jours après la livraison) avant de pouvoir la pitcher. Choisir la date de sortie demande DistroKid Musician Plus ou Ultimate. Ensuite, recopie chaque ISRC et l’UPC dans l’app. Pour un titre déjà sorti, saisis son ISRC existant et laisse le single en ligne. Décide dès maintenant pour YouTube Money (Content ID) : si tu l’actives, mets ta propre chaîne en liste blanche. |
| 11 | `sacem_declared` | distribution | — | Works declared to SACEM | Œuvres déclarées à la Sacem | Declare each new song once its title and credits are final, and before you post any snippet or upload it. Songs already declared with an earlier release are skipped. | Déclare chaque nouveau titre une fois titre et crédits figés, et avant de publier un extrait ou de l’envoyer. Les titres déjà déclarés pour une sortie précédente sont ignorés. |
| 12 | `press_kit_updated` | pitching | — | Press kit updated | Dossier de presse à jour | Bio, photo, links and the new music. Put the same new photo on every profile. | Bio, photo, liens et la nouvelle musique. Mets la même nouvelle photo sur chaque profil. |
| 13 | `spotify_pitch` | pitching | — | Spotify editorial pitch sent | Pitch éditorial Spotify envoyé | In Spotify for Artists, Music, Upcoming. Spotify takes one pitch at a time, and only for a song that is not out yet: wait until the previously pitched song is live, and never pitch a single that is already out. Seven days before release is the minimum; four weeks is the target. | Dans Spotify for Artists, Music, Upcoming. Spotify n’accepte qu’un pitch à la fois, et seulement pour un titre pas encore sorti : attends que le titre pitché avant soit en ligne, et ne pitche jamais un single déjà sorti. Sept jours avant la sortie est le minimum ; quatre semaines est la cible. |
| 14 | `media_outreach` | pitching | — | Blogs and media contacted | Blogs et médias contactés | Targeted independent rock and prog blogs, webzines and radios. For a lead single, offer a premiere. | Blogs, webzines et radios rock et prog indépendants, ciblés. Pour un premier single, propose une exclusivité. |
| 15 | `curators_contacted` | pitching | — | Curators contacted (5+) | Curateurs contactés (5 ou plus) | Groover, community playlists, niche rock and prog curators. | Groover, playlists communautaires, curateurs rock et prog de niche. |
| 16 | `presave_live` | promotion | — | Pre-save link live | Lien de pré-sauvegarde en ligne | Use the DistroKid HyperFollow link and put it in every bio and story. Spotify’s own pre-save (Countdown Pages) needs 3,000 monthly active listeners and does not exist for singles. | Utilise le lien HyperFollow de DistroKid et mets-le dans chaque bio et chaque story. La pré-sauvegarde de Spotify (Countdown Pages) demande 3 000 auditeurs actifs mensuels et n’existe pas pour les singles. |
| 17 | `teasers_ready` | promotion | — | Teaser clips ready | Teasers prêts | First batch edited from the video shoot: at least twelve clips (six per new song on an EP or album), 9:16, captions burned in, exported without any app’s watermark. Riff clip, behind the scenes, a piece of the chorus. | Premier lot monté à partir du tournage vidéo : au moins douze clips (six par nouveau titre pour un EP ou un album), en 9:16, sous-titres incrustés, exportés sans filigrane d’aucune app. Extrait de riff, coulisses, un bout de refrain. |
| 18 | `cover_reveal` | promotion | — | Cover revealed | Pochette dévoilée | Post the cover with the release date and the pre-save link, the day the pre-save goes live. Pin it on Instagram and TikTok until release day. | Publie la pochette avec la date de sortie et le lien de pré-sauvegarde, le jour où la pré-sauvegarde ouvre. Épingle-la sur Instagram et TikTok jusqu’au jour de sortie. |
| 19 | `tracklist_reveal` | promotion | — | Tracklist revealed | Tracklist dévoilée | Titles and running order. | Titres et ordre des morceaux. |
| 20 | `snippet_posted` | promotion | — | Snippet posted | Extrait publié | Fifteen to thirty seconds of the strongest moment. | Quinze à trente secondes du moment le plus fort. |
| 21 | `countdown_posted` | promotion | — | Countdown posted | Compte à rebours publié | Story countdown with the pre-save link. | Compte à rebours en story avec le lien de pré-sauvegarde. |
| 22 | `canvas_uploaded` | release | — | Spotify Canvas uploaded | Canvas Spotify envoyé | In Spotify for Artists, Music, Upcoming: a 3 to 8 second vertical loop (9:16, at least 720 px tall, MP4, no sound, no promotional text) on the song you pitched. It goes live with the release. Cut it from the video shoot. | Dans Spotify for Artists, Music, Upcoming : une boucle verticale de 3 à 8 secondes (9:16, 720 px de haut minimum, MP4, sans son, sans texte promotionnel) sur le titre pitché. Elle passe en ligne avec la sortie. Tire-la du tournage vidéo. |
| 23 | `profiles_updated` | release | — | Links and bios updated | Liens et bios à jour | Linktree, Spotify (Artist Pick), Apple Music for Artists, Instagram, TikTok and YouTube. Pin the out-now video in place of the cover. | Linktree, Spotify (Artist Pick), Apple Music for Artists, Instagram, TikTok et YouTube. Épingle la vidéo « c’est sorti » à la place de la pochette. |
| 24 | `release_day_posts` | release | — | Release day posts | Posts du jour de sortie | Stories through the day with the link sticker, a reshare of every mention, a photo carousel and a thank-you to everyone who pre-saved. | Des stories toute la journée avec le sticker lien, un repartage de chaque mention, un carrousel photo et un merci à celles et ceux qui ont pré-sauvegardé. |
| 25 | `replies_48h` | release | — | Every comment answered | Réponse à chaque commentaire | Answer comments and shares within 48 hours: the algorithms watch the first days. | Réponds aux commentaires et partages sous 48 heures : les algorithmes regardent les premiers jours. |
| 26 | `youtube_checked` | release | — | YouTube Music checked | YouTube Music vérifié | The Art Track and Topic page appear after release: link them to your channel and add your own video. If YouTube Money (Content ID) is on, clear any claim on your clips. Set the Art Track as the related video of this song’s Shorts. | L’Art Track et la page Topic apparaissent après la sortie : relie-les à ta chaîne et ajoute ta propre vidéo. Si YouTube Money (Content ID) est activé, fais lever toute revendication sur tes clips. Choisis l’Art Track comme vidéo associée des Shorts de ce titre. |
| 27 | `video_posted` | promotion | — | Clip or live video posted | Clip ou vidéo live publié | A second wave of attention one week after release. | Une deuxième vague d’attention une semaine après la sortie. |
| 28 | `second_wave` | pitching | — | Second wave of curators | Deuxième vague de curateurs | New curators, now with the first streams as proof. | De nouveaux curateurs, avec les premières écoutes comme preuve. |
| 29 | `stats_reviewed` | review | — | Stats reviewed, learnings noted | Stats analysées, leçons notées | Spotify for Artists sources, cities and saves; Release Radar runs about four weeks. What worked; decide the next release. On Instagram, TikTok and YouTube, note the three clips with the best watch time and shares, and film more of those at the next shoot. | Sources, villes et sauvegardes dans Spotify for Artists ; la Release Radar dure environ quatre semaines. Ce qui a marché ; décide la prochaine sortie. Sur Instagram, TikTok et YouTube, note les trois clips avec le meilleur temps de visionnage et le plus de partages, et tournes-en davantage au prochain tournage. |
| 30 | `shot_list_ready` | visuals | — | Shot list and hooks written | Liste de plans et accroches écrites | List every clip to film at the video shoot: a full take of each song on guitar and on bass, the vocal takes, the story of the song in 15, 30 and 45 seconds, a tone clip, B-roll from the visual brief, the Canvas loop and the release-week pieces to camera. Write two or three opening lines per clip. Plan three looks and two places, so one day of footage lasts weeks. | Liste chaque clip à tourner au tournage vidéo : une prise complète de chaque titre à la guitare et à la basse, les prises de voix, l’histoire du morceau en 15, 30 et 45 secondes, un clip de son, des plans d’ambiance tirés du brief visuel, la boucle Canvas et les prises face caméra de la semaine de sortie. Écris deux ou trois accroches par clip. Prévois trois tenues et deux lieux, pour qu’une journée de tournage dure des semaines. |
| 31 | `video_shoot` | visuals | — | Video shoot done | Tournage vidéo fait | Vertical 9:16, with the master playing loud for sync. Film the shot list in batches: playthroughs, then vocal takes, then pieces to camera, then silent B-roll and the 3 to 8 second Canvas loop. Keep the camera rolling for bloopers. On an EP or album, film the songs no earlier shoot covered. Link the footage folder to this step. | En vertical 9:16, le master à fond pour la synchro. Tourne la liste de plans par lots : playthroughs, puis prises de voix, puis face caméra, puis plans d’ambiance muets et la boucle Canvas de 3 à 8 secondes. Laisse tourner la caméra pour le bêtisier. Pour un EP ou un album, filme les titres qu’aucun tournage précédent n’a couverts. Lie le dossier des rushs à cette tâche. |
| 32 | `spotify_clips_added` | release | — | Spotify Clips added | Clips Spotify ajoutés | In Spotify for Artists, Video & Visuals: vertical videos with sound, 3 to 30 seconds, attached to the upcoming release; they go live on release day. Use the story of the song. Clips are in beta and not in every market: skip this step if the upload is not offered. | Dans Spotify for Artists, Video & Visuals : des vidéos verticales avec le son, de 3 à 30 secondes, rattachées à la sortie à venir ; elles passent en ligne le jour de la sortie. Utilise l’histoire du morceau. Les Clips sont en bêta et pas disponibles partout : ignore cette tâche si l’envoi n’est pas proposé. |
| 33 | `release_week_ready` | release | — | Release-week videos ready | Vidéos de la semaine de sortie prêtes | The release-week videos edited and captioned: the day before, release day (morning, midday, evening) and the day after. Schedule them where the app allows it, and test the HyperFollow link. | Les vidéos de la semaine de sortie montées et sous-titrées : la veille, le jour de sortie (matin, midi, soir) et le lendemain. Programme-les quand l’app le permet, et teste le lien HyperFollow. |
| 34 | `official_sound_live` | release | — | Official sound live on TikTok, Instagram and YouTube | Son officiel en ligne sur TikTok, Instagram et YouTube | Search the song in each app’s audio picker. Once it is there, every new video of the song uses it: the clip then links to the song’s page, and TikTok offers to add the song to a music app. If it is missing, post with your own audio and check again each week. Claim the TikTok Artist Account once a release is delivered. | Cherche le titre dans le sélecteur audio de chaque app. Dès qu’il y est, chaque nouvelle vidéo du titre l’utilise : le clip renvoie alors à la page du titre, et TikTok propose d’ajouter le titre à une app de musique. S’il manque, publie avec ton propre son et revérifie chaque semaine. Revendique le compte artiste TikTok dès qu’une sortie est livrée. |
| 35 | `lyrics_synced` | release | — | Synced lyrics sent to Musixmatch | Paroles synchronisées envoyées à Musixmatch | Claim your Musixmatch artist profile and send time-synced lyrics for each new song: Spotify and Instagram show lyrics from Musixmatch. Some accounts can send them before release, others only once the song is live; the review takes a few days. | Revendique ton profil artiste Musixmatch et envoie les paroles synchronisées de chaque nouveau titre : Spotify et Instagram affichent les paroles de Musixmatch. Certains comptes peuvent les envoyer avant la sortie, d’autres seulement une fois le titre en ligne ; la validation prend quelques jours. |
| 36 | `post_release_shoot` | visuals | — | Post-release shoot done | Tournage d’après-sortie fait | Two weeks after release, film what the first footage lacks: a live-style performance of the chorus, a stripped version, how to play the main riff (slow, then full speed), new pieces to camera answering comments, fresh B-roll. Add one new clip for each other song still in rotation. | Deux semaines après la sortie, filme ce qui manque aux premières images : une performance du refrain façon live, une version dépouillée, comment jouer le riff principal (lent, puis à vitesse réelle), de nouvelles prises face caméra qui répondent aux commentaires, de nouveaux plans d’ambiance. Ajoute un nouveau clip pour chaque autre titre encore en rotation. |
| 37 | `second_batch_edited` | promotion | — | Post-release clips edited | Clips d’après-sortie montés | At least ten clips from the post-release shoot, 9:16, captions burned in, exported clean. They keep the videos going when the first footage runs out. | Au moins dix clips du tournage d’après-sortie, en 9:16, sous-titres incrustés, exportés sans filigrane. Ils prennent le relais quand les premières images s’épuisent. |
| 38 | `promo_checkpoint` | review | — | Promotion reviewed, song by song | Promotion revue, titre par titre | Twelve weeks after release, look at each song’s views, shares, saves and new followers: keep it in rotation or stop promoting it. Nothing stops by itself. | Douze semaines après la sortie, regarde les vues, partages, sauvegardes et nouveaux abonnés de chaque titre : garde-le en rotation ou arrête sa promotion. Rien ne s’arrête tout seul. |

## Offsets per template

Days from D; — means the step is not in that template.

| Key | Single | EP | Album |
|---|---|---|---|
| `mix_approved` | −56 | −70 | −84 |
| `master_delivered` | −42 | −56 | −70 |
| `instrumental_bounced` | −56 | −70 | −84 |
| `visual_brief` | −49 | −98 | −112 |
| `photo_shoot` | −35 | −84 | −98 |
| `artwork_ready` | −42 | −49 | −63 |
| `lead_single_out` | — | −49 | −63 |
| `second_single_out` | — | — | −35 |
| `metadata_ready` | −37 | −44 | −51 |
| `distribution_submitted` | −35 | −42 | −49 |
| `sacem_declared` | −42 | −56 | −70 |
| `press_kit_updated` | −28 | −35 | −42 |
| `spotify_pitch` | −28 | −28 | −28 |
| `media_outreach` | −28 | −28 | −35 |
| `curators_contacted` | −21 | −21 | −21 |
| `presave_live` | −21 | −28 | −28 |
| `teasers_ready` | −21 | −21 | −21 |
| `cover_reveal` | −21 | −28 | −28 |
| `tracklist_reveal` | — | −14 | −14 |
| `snippet_posted` | −7 | −7 | −7 |
| `countdown_posted` | −3 | −3 | −3 |
| `canvas_uploaded` | −7 | −7 | −7 |
| `profiles_updated` | 0 | 0 | 0 |
| `release_day_posts` | 0 | 0 | 0 |
| `replies_48h` | 2 | 2 | 2 |
| `youtube_checked` | 3 | 3 | 3 |
| `video_posted` | 7 | 7 | 7 |
| `second_wave` | 7 | 7 | 7 |
| `stats_reviewed` | 28 | 28 | 28 |
| `shot_list_ready` | −42 | −42 | −56 |
| `video_shoot` | −35 | −35 | −49 |
| `spotify_clips_added` | −7 | −7 | −7 |
| `release_week_ready` | −2 | −2 | −2 |
| `official_sound_live` | 0 | 0 | 0 |
| `lyrics_synced` | 1 | 1 | 1 |
| `post_release_shoot` | 14 | 14 | 14 |
| `second_batch_edited` | 21 | 21 | 21 |
| `promo_checkpoint` | 84 | 84 | 84 |
| **Steps** | **35** | **37** | **38** |

- D is a Friday, so −56, −42, −35, −28, −21, −7, 0, 14, 21 and 84 are Fridays; −44 and −37 are Wednesdays, which keeps two days of slack before each upload; −2 (release-week videos ready) is the Wednesday before and +1 (synced lyrics) the Saturday after. The plan runs to week 12 (+84, the promotion checkpoint). No offset is outside −730..365.
- Rows 30–38 were **appended** (positions 29–37) so that no stored position changes; a plan made before them gets them through P14.
- **Single**, in time order: mix and instrumentals −56, brief −49, master, SACEM, artwork and shot list −42, metadata −37, upload, photo shoot and video shoot −35, press kit, pitch and outreach −28. The artwork comes after the mix; only the brief is earlier. The photo shoot follows the artwork so it lines up with a parent's shoots; its hint says to shoot before the artwork when the cover is a photo.
- **EP**: brief −98 (the lead single's brief day, so one brief serves both), shoot −84, mix −70, master and SACEM −56, artwork and lead single −49, metadata −44, upload −42, pitch −28. The EP pitch comes 21 days after the lead single is live, so the one-pitch queue is free.
- **Album**: brief −112, shoot −98, mix −84, master and SACEM −70, artwork and lead single −63, metadata −51, upload −49, second single −35, pitch −28. The second single's pitch window opens at −63 and the album's at −35, each with a week of slack, and W5 (42 days) still holds.

`docs/business/plan.md`, the code templates and the English step titles are checked against each other by `tests/unit/Docs/TemplatesDoc.test.ts`.
