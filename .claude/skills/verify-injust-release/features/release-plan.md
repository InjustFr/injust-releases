# Release plan

The Plan tab of a release: a dated list of steps counted back from release day, in two views, with every step editable.

## Sub-features

- `plan-views` the `Plan view` toggle `Weeks` and `Phases` (`?plan=phases`); `Counted back from release day. Each heavy rule closes a week.`
- `plan-weeks` week blocks `Week ending <day>`, offsets `D−28`, `D`, `D+7`, the `Today, <day>. Next: <step>, <due>.` rule, the `Out. <longDate>` release-day rule, collapsed runs `N weeks, all done.`, `Nothing due`.
- `plan-phases` phase groups `Production`, `Visuals`, `Distribution`, `Pitching`, `Promotion`, `Release week`, `Review`.
- `step-row` checkbox (done or to do), title, `Moved` and `Fixed date` marks, files, notes, `N days late`; locked automatic steps (`Completes itself when every song is mixed.`, `3 of 5 mixed`, `No single scheduled yet.`).
- `step-gates` gate notes on steps (`Can be pitched: all 5 songs.`, ISRC reuse notes, `Results: ...` and `Review the songs…` on the promotion review).
- `step-menu` each step's `More actions`: `Edit step…`, `Mark as in progress`, `Skip step`, `Reopen step`, `Link files…`, `Move to another day…`, `Fix this date` / `Let it move with the release`, `Delete step…` (custom steps).
- `add-step` the `Add a step` dialog: `Title`, `Phase`, `When` (`Weeks from release day` or `On a date`), `Keep this date if the release moves`, `Add step`; toast `Step added: <title>.`
- `edit-step` `Edit step`: `Title` (empty uses the template's), `Notes`, `Date`, `Files`; `Save step`.
- `move-step` `Move <step>`: `New day`, `Move step`; toast `Moved <step> to <day>.`
- `delete-step` alert `Delete "<title>"?` with `Delete step`.
- `template-update` the banner `The plan template has N new steps...` with `Review the new steps…` and the dialog `Add the new steps` (ticked steps are added to do, unticked as skipped).
- `restore-template` `Restore template steps` in the release menu; toast `Restored N template steps.`
- `shoot-hints` notes on shoot steps (`Same day as <release>'s <step>: one session can cover both.`, `To film: <songs>.`, `Video: <kind>, <song>. It is in Publishing.`).
- `plan-footage` a step with clips shows `N clips, N ready.`
- `no-date` `Set a release date to put dates on this plan.`; `backCatalogue`: `This release was added after it came out, so it has no plan.`

## How to get to it (user POV)

- Release page › `Plan` tab, ⌘⌥2 on a release page, `#/releases/<id>?tab=plan`, What's next `Open in the plan`, the sidebar late count.
- A step's menu or right-click; the key `n` adds a step; Enter opens details; `r`, `l`, `m`, `p`, `s` act on the focused step.

## Driving it with Playwright

Preconditions: `seedDemo` release `Untitled EP`; open `#/releases/<id>?tab=plan`.

- **Views.** buttons `Weeks` and `Phases`; phases show level-2 headings `Production`...`Review`.
- **Rows.** `[data-plan-row]` (role group named by the step title) with `getByRole('button', { name: 'More actions' })`; checkbox named by the title.
- **Dialogs.** `Add a step` button; row menu `Edit step…`, `Move to another day…`; dialogs `Add a step`, `Edit step`, `/^Move /`.
- **Tick.** click the checkbox: toast `Marked <step> as done.`, `Undo`; `plan_steps.status` becomes `done`.
- **Stored result.** `SELECT template_key, status, pinned_on FROM plan_steps WHERE release_id = ?`.

## Gotchas

- `Delete step…` only appears for steps you added (and removable template steps); on a template step the menu ends at `Fix this date`.
- Automatic gate steps cannot be ticked by hand.
- The template-update banner needs a plan made from an older template; the tour does not produce one (listed, not driven).
- A date change re-times every step that is not fixed or done.
