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
- **P7** **Restore template steps** adds the template keys missing from the plan, at their template offset, and changes nothing else. Running it twice adds nothing. On an empty back-catalogue plan (P1) it generates the whole template. — `Plan::restoreTemplateSteps()`, `RestoreTemplateStepsHandler`
- **P8** Steps use the same four statuses as stages (G1, without G3): done or skipped records `completedAt`, reopening clears it. — `Plan::setStepStatus()`, `PlanStep::withStatus()`
- **P9** Steps are ordered by deadline (none last), then offset, then position, then id. — `Plan::ordered()`
- **P10** A **custom step** has a title (1–120 characters after trimming), a phase, and an offset (−730..365) or a deadline. A deadline needs D and is stored as its offset from D. Custom steps come after the template steps in position order. — `Plan::addStep()`, `Plan::addStepOn()`, `AddPlanStepHandler`, `EmptyStepTitle`, `OffsetOutOfRange`, `PlanNeedsReleaseDate`
- **P11** A template step's title can be overridden. Clearing it restores the template title. A custom step always keeps a title. Any step takes notes (up to 2000 characters). — `Plan::editStep()`, `PlanStep::edited()`, `EmptyStepTitle`
- **P12** **Catch up** closes, in one action, every open step of a release that is not gated and whose deadline is before today, as **done** or **skipped** (Louis chooses). Gated steps, steps due today or later and steps without a deadline are untouched. The release page offers it when 3 or more steps are overdue, which is typical when a release already in progress is entered. — `Plan::catchUp()`, `CatchUpPlanHandler`
- **P13** Once a release's **DistroKid upload step is done**, rescheduling D, changing the type and editing the tracklist show a notice: DistroKid already holds the old data, so edit the release there (a re-upload starts delivery over and may cost the pitch); the pre-save, Canvas and cover reveal also carry the old date. Nothing is blocked. — `ReleaseViews` (`deliveredToDistributor`)

## Dates

- **D1** "Today" is the computer's current date in its time zone, as the app process sees it; a change of the system time zone applies after a restart. The window checks the date every minute and, when the day changes (the app left open across midnight), refreshes every view it follows, so overdue states, countdowns and the today rule move on without a focus change. — `Today`, `SystemClock`, `watchDayChange()` (`dates/rollover.ts`), `useDates`
- **D2** A step is **overdue** when it is open (to do or in progress) and its deadline is before today. Done or skipped steps, and steps without a deadline, are never overdue. Pinned steps of an unscheduled release can be overdue. Gated steps are judged on their effective status (X2). A deadline that is today is not overdue, whatever the hour. — `Deadlines`, `PlanViews`
- **D3** **What's next** lists every open step that has a deadline, of every release (out or not, scheduled or not, pinned steps included), and every open Mixing or Mastering stage at its needed-by day (X3), grouped into:
  - **overdue** (before today);
  - **this week** (today to the coming Friday; a Friday ends its own week);
  - **next week** (the following Saturday to Friday);
  - **later** (up to today + 56 days);
  - **beyond** (counted, not listed).

  Items are ordered by deadline, then release (by D, none last, then creation), then song stages before steps; steps then follow P9, and song stages their track position, Mixing before Mastering. The page also shows the next release (the earliest one not out with a D), the releases without D, the release-day announcement (R8) and up to **6 songs** with an open needed-by day (earliest day first, then the most advanced song).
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
- The tab opens on the step named in the address (`#step-<id>`, from What's next), scrolled into view, focused and marked (selected fill and an inset ink outline) until it loses focus, so a jump by mouse shows where it landed; else the week of the first late step, else the week holding today. The intro says "Counted back from release day. Each heavy rule closes a week." in Weeks. **Phases** (`?plan=phases`) lists the same rows under the phase names, each with its own offset and date, and its intro says "Grouped by phase, each step with its offset from release day.", since it has no Friday rules. Without D the tab says so with Set release date; a back-catalogue release (out, empty plan, P1) says it has no plan and offers Restore template steps. When 3 or more steps are late, the **catch-up** banner (P12) asks for a confirmation before closing them done or skipped. — `ReleasePlan`, `CatchUpBanner`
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
- **Metadata and credits ready** and **Uploaded to DistroKid** list each song already out on another release, with its ISRC to reuse or a request to record it (`reusedIsrcs`, W10).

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
| 5 | `photo_shoot` | visuals | — | Photo shoot done | Séance photo faite | Press kit and social photos, needed from the lead single onwards. | Photos pour le dossier de presse et les réseaux, nécessaires dès le premier single. |
| 6 | `artwork_ready` | visuals | — | Cover artwork ready | Pochette prête | 3000 × 3000 px, JPG or PNG, RGB. No URLs, handles or promotional text, and readable as a thumbnail. | 3000 × 3000 px, JPG ou PNG, RVB. Ni URL, ni pseudo, ni texte promotionnel, et lisible en miniature. |
| 7 | `lead_single_out` | promotion | single rank 1 | Lead single out | Premier single sorti | Release the lead single six to eight weeks before. Pick the song that best represents the EP; the song you pitch for the EP must be another one, still unreleased. | Sors le premier single six à huit semaines avant. Choisis le titre qui représente le mieux l’EP ; celui que tu pitches pour l’EP doit être un autre, pas encore sorti. |
| 8 | `second_single_out` | promotion | single rank 2 | Second single out | Deuxième single sorti | About four weeks after the lead single, so that each one can be pitched. | Environ quatre semaines après le premier single, pour que chacun puisse être pitché. |
| 9 | `metadata_ready` | distribution | — | Metadata and credits ready | Métadonnées et crédits prêts | Titles, songwriter credits, genre, language, lyrics and the explicit flag (a profane title counts). Leave ISRC and UPC empty for new songs: DistroKid generates them. For a song already out, use the same title, artists, credits and audio as its first release. Fix the track order now. | Titres, crédits d’auteur, genre, langue, paroles et mention explicite (un titre grossier compte). Laisse l’ISRC et l’UPC vides pour les nouveaux titres : DistroKid les génère. Pour un titre déjà sorti, reprends les mêmes titre, artistes, crédits et audio que sa première sortie. Fige l’ordre des titres maintenant. |
| 10 | `distribution_submitted` | distribution | — | Uploaded to DistroKid | Envoyé sur DistroKid | Upload five weeks before for a single, six for an EP, seven for an album: the release must show under Music > Upcoming in Spotify for Artists (about three days after delivery) before you can pitch it. Choosing the release date needs DistroKid Musician Plus or Ultimate. Afterwards copy every ISRC and the UPC into the app. For a song already out, enter its existing ISRC and keep the single live. Decide on YouTube Money (Content ID) now: if you turn it on, whitelist your own channel. | Envoie cinq semaines avant pour un single, six pour un EP, sept pour un album : la sortie doit apparaître dans Music > Upcoming de Spotify for Artists (environ trois jours après la livraison) avant de pouvoir la pitcher. Choisir la date de sortie demande DistroKid Musician Plus ou Ultimate. Ensuite, recopie chaque ISRC et l’UPC dans l’app. Pour un titre déjà sorti, saisis son ISRC existant et laisse le single en ligne. Décide dès maintenant pour YouTube Money (Content ID) : si tu l’actives, mets ta propre chaîne en liste blanche. |
| 11 | `sacem_declared` | distribution | — | Works declared to SACEM | Œuvres déclarées à la Sacem | Declare each new song once its title and credits are final, and before you post any snippet or upload it. Songs already declared with an earlier release are skipped. | Déclare chaque nouveau titre une fois titre et crédits figés, et avant de publier un extrait ou de l’envoyer. Les titres déjà déclarés pour une sortie précédente sont ignorés. |
| 12 | `press_kit_updated` | pitching | — | Press kit updated | Dossier de presse à jour | Bio, photo, links and the new music. | Bio, photo, liens et la nouvelle musique. |
| 13 | `spotify_pitch` | pitching | — | Spotify editorial pitch sent | Pitch éditorial Spotify envoyé | In Spotify for Artists, Music, Upcoming. Spotify takes one pitch at a time, and only for a song that is not out yet: wait until the previously pitched song is live, and never pitch a single that is already out. Seven days before release is the minimum; four weeks is the target. | Dans Spotify for Artists, Music, Upcoming. Spotify n’accepte qu’un pitch à la fois, et seulement pour un titre pas encore sorti : attends que le titre pitché avant soit en ligne, et ne pitche jamais un single déjà sorti. Sept jours avant la sortie est le minimum ; quatre semaines est la cible. |
| 14 | `media_outreach` | pitching | — | Blogs and media contacted | Blogs et médias contactés | Targeted independent rock and prog blogs, webzines and radios. For a lead single, offer a premiere. | Blogs, webzines et radios rock et prog indépendants, ciblés. Pour un premier single, propose une exclusivité. |
| 15 | `curators_contacted` | pitching | — | Curators contacted (5+) | Curateurs contactés (5 ou plus) | Groover, community playlists, niche rock and prog curators. | Groover, playlists communautaires, curateurs rock et prog de niche. |
| 16 | `presave_live` | promotion | — | Pre-save link live | Lien de pré-sauvegarde en ligne | Use the DistroKid HyperFollow link and put it in every bio and story. Spotify’s own pre-save (Countdown Pages) needs 3,000 monthly active listeners and does not exist for singles. | Utilise le lien HyperFollow de DistroKid et mets-le dans chaque bio et chaque story. La pré-sauvegarde de Spotify (Countdown Pages) demande 3 000 auditeurs actifs mensuels et n’existe pas pour les singles. |
| 17 | `teasers_ready` | promotion | — | Teaser clips ready | Teasers prêts | Riff clip, behind the scenes, a piece of the chorus. | Extrait de riff, coulisses, un bout de refrain. |
| 18 | `cover_reveal` | promotion | — | Cover revealed | Pochette dévoilée | Post the cover with the release date and the pre-save link, the day the pre-save goes live. | Publie la pochette avec la date de sortie et le lien de pré-sauvegarde, le jour où la pré-sauvegarde ouvre. |
| 19 | `tracklist_reveal` | promotion | — | Tracklist revealed | Tracklist dévoilée | Titles and running order. | Titres et ordre des morceaux. |
| 20 | `snippet_posted` | promotion | — | Snippet posted | Extrait publié | Fifteen to thirty seconds of the strongest moment. | Quinze à trente secondes du moment le plus fort. |
| 21 | `countdown_posted` | promotion | — | Countdown posted | Compte à rebours publié | Story countdown with the pre-save link. | Compte à rebours en story avec le lien de pré-sauvegarde. |
| 22 | `canvas_uploaded` | release | — | Spotify Canvas uploaded | Canvas Spotify envoyé | In Spotify for Artists, Music, Upcoming: a 3 to 8 second vertical loop (9:16, at least 720 px tall, MP4, no sound, no promotional text) on the song you pitched. It goes live with the release. | Dans Spotify for Artists, Music, Upcoming : une boucle verticale de 3 à 8 secondes (9:16, 720 px de haut minimum, MP4, sans son, sans texte promotionnel) sur le titre pitché. Elle passe en ligne avec la sortie. |
| 23 | `profiles_updated` | release | — | Links and bios updated | Liens et bios à jour | Linktree, Spotify (Artist Pick), Apple Music for Artists, Instagram, TikTok and YouTube. | Linktree, Spotify (Artist Pick), Apple Music for Artists, Instagram, TikTok et YouTube. |
| 24 | `release_day_posts` | release | — | Release day posts | Posts du jour de sortie | Feed post, story and a thank-you to everyone who pre-saved. | Post, story et un merci à celles et ceux qui ont pré-sauvegardé. |
| 25 | `replies_48h` | release | — | Every comment answered | Réponse à chaque commentaire | Answer comments and shares within 48 hours: the algorithms watch the first days. | Réponds aux commentaires et partages sous 48 heures : les algorithmes regardent les premiers jours. |
| 26 | `youtube_checked` | release | — | YouTube Music checked | YouTube Music vérifié | The Art Track and Topic page appear after release: link them to your channel and add your own video. If YouTube Money (Content ID) is on, clear any claim on your clips. | L’Art Track et la page Topic apparaissent après la sortie : relie-les à ta chaîne et ajoute ta propre vidéo. Si YouTube Money (Content ID) est activé, fais lever toute revendication sur tes clips. |
| 27 | `video_posted` | promotion | — | Clip or live video posted | Clip ou vidéo live publié | A second wave of attention one week after release. | Une deuxième vague d’attention une semaine après la sortie. |
| 28 | `second_wave` | pitching | — | Second wave of curators | Deuxième vague de curateurs | New curators, now with the first streams as proof. | De nouveaux curateurs, avec les premières écoutes comme preuve. |
| 29 | `stats_reviewed` | review | — | Stats reviewed, learnings noted | Stats analysées, leçons notées | Spotify for Artists sources, cities and saves; Release Radar runs about four weeks. What worked; decide the next release. | Sources, villes et sauvegardes dans Spotify for Artists ; la Release Radar dure environ quatre semaines. Ce qui a marché ; décide la prochaine sortie. |

## Offsets per template

Days from D; — means the step is not in that template.

| Key | Single | EP | Album |
|---|---|---|---|
| `mix_approved` | −56 | −70 | −84 |
| `master_delivered` | −42 | −56 | −70 |
| `instrumental_bounced` | −56 | −70 | −84 |
| `visual_brief` | −49 | −98 | −112 |
| `photo_shoot` | — | −84 | −98 |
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
| **Steps** | **25** | **28** | **29** |

- D is a Friday, so −42, −35, −28, −21, −7 and 0 are Fridays; −44 and −37 are Wednesdays, which keeps two days of slack before each upload. No offset is outside −730..365.
- **Single**, in time order: mix and instrumentals −56, brief −49, master, SACEM and artwork −42, metadata −37, upload −35, press kit, pitch and outreach −28. The artwork comes after the mix; only the brief is earlier.
- **EP**: brief −98 (the lead single's brief day, so one brief serves both), shoot −84, mix −70, master and SACEM −56, artwork and lead single −49, metadata −44, upload −42, pitch −28. The EP pitch comes 21 days after the lead single is live, so the one-pitch queue is free.
- **Album**: brief −112, shoot −98, mix −84, master and SACEM −70, artwork and lead single −63, metadata −51, upload −49, second single −35, pitch −28. The second single's pitch window opens at −63 and the album's at −35, each with a week of slack, and W5 (42 days) still holds.

`docs/business/plan.md`, the code templates and the English step titles are checked against each other by `tests/unit/Docs/TemplatesDoc.test.ts`.
