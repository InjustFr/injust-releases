---
name: verify-injust-release
description: Drive Injust Release (the local macOS Electron + Vue app where Louis plans albums, EPs and singles) the way a user does, headless and against a throwaway database, and capture screenshots plus stored state as proof. Use to prove a change to any screen, dialog, command or IPC channel works in the real app, not only in unit tests.
---

# Verify Injust Release

Surface: a desktop window. There is no server, no Docker and no port. The only safe way to launch the app is Playwright `_electron` with `INJUST_E2E=1`: the window is invisible (transparent, click-through, no Dock icon, no focus), `HOME`, `INJUST_USER_DATA_DIR` and the temp folder point into a sandbox, and the clock is frozen at `2026-10-08T09:00:00+02:00`. Louis's real database (`~/Library/Application Support/Injust Release/`), `~/Music` and `~/Nextcloud` are never read or written.

Never launch it any other way (`npm run dev`, `npm start`, `electron .`, `INJUST_E2E_VISIBLE=1`). Never point a script at a real path. Two runs side by side are fine: each gets its own sandbox.

One helper does everything: `.claude/skills/verify-injust-release/scripts/verify` (written `verify` below; call it by that path from the repo root).

## Launch

```
verify up        # npm ci --prefer-offline if node_modules is missing, then npm run build
verify doctor    # read-only: deps present, out/ newer than src/, sandbox and evidence paths, stray processes
```

`verify up` is the whole startup: the app itself starts inside each run, from an empty sandbox. A fresh database opens the Welcome page; `mainWindow(app)` from `tests/e2e/support/app.ts` completes onboarding and lands on What's next. Rebuild with `verify up` after every source change: the app runs from `out/`, not from `src/`. Ready means `verify doctor` prints `OK: ready to drive`.

## Doctor

Run `verify doctor` first, and again whenever a run behaves oddly. `FAIL out/ is older than src/` means you are about to verify stale code.

## Drive

Write a Playwright script named `<name>.verify.ts` (anywhere in the repo, for example `.verify/scripts/`) and run it:

```
verify run .verify/scripts/my-path.verify.ts
```

It is a normal Playwright test that reuses the project's e2e support. `scripts/songs-stages.verify.ts` is a complete, working example: copy it.

```ts
import { expect, test } from '<relative path to>/tests/e2e/support/app';
import { answerDialogs, call, toast, clickMenuItem } from '<relative path to>/tests/e2e/support/helpers';
test('name', async ({ app, page, sandbox }) => { ... });
```

- Fixtures start lazily: name `page` (or `app`) in the test arguments, or no app is launched and `sandbox.userData` stays empty. `page` is the main window, already onboarded and on What’s next. `app` is the Electron app, `sandbox` has `root`, `home` and `userData`.
- Handles: roles and names as the UI shows them (`getByRole('link', { name: 'Songs', exact: true })` in the `Navigation` landmark), `data-test` ids through `getByTestId` (`toast`, `player`), `data-song-row`, `data-post-key`. Prefer them to CSS.
- Native dialogs (Link files, backup folder, export) cannot be clicked headless: `answerDialogs(app, [paths])` makes them return the paths you choose. Menu items: `clickMenuItem(app, 'Shift+CmdOrCtrl+N')`. Both are the same substitutions the project's own e2e uses.
- Fixture files (silent or tone WAV, AIFF, PNG) come from `tests/support/AudioFixtures`, written into `sandbox.root`.
- A seeded catalogue (songs, a single, an EP, promotion) is `seedDemo(sandbox)` from `tests/e2e/support/demo.ts`, then `launch(sandbox, { now: DEMO_NOW })`; see `features/publishing-plan.md`.
- `call(page, 'show-song', { id })` reads state through the app's own IPC channels (names in `src/contract/channels.ts`). Use it to read; do the action through the UI.
- To restart the app on the same data, `launch(sandbox)` again after `app.close()`.

The map of every screen and how to reach it is `features/README.md`, one file per area. `scripts/tour.verify.ts` visits every mapped screen and dialog it can reach and screenshots each:

```
verify run .claude/skills/verify-injust-release/scripts/tour.verify.ts
```

## Evidence

All proof goes to `.verify/evidence/` (gitignored, never deleted by `down`). The script gets the path as `process.env.VERIFY_EVIDENCE`.

A proof is: a screenshot before the action and after it (`page.screenshot`, the window is invisible but renders), the visible result asserted in the UI, and the stored result read a second way. For storage, open the sandbox database read-only from the script: `new DatabaseSync(join(sandbox.userData, 'injust-releases.sqlite'), { readOnly: true })` (`node:sqlite`; tables `songs`, `stages`, `releases`, `tracks`, `plan_steps`, `file_links`, `posts`, `preferences`). Files an action should have written (backups, exports) are checked on disk under `sandbox.root`. Look at the screenshot: a passing assertion on a blank or half-loaded window is not proof.

Do the real user path: click, type and press keys. Reading with IPC `call` is fine; changing state with `call` is setup, not proof. The app never writes user files; a feature that appears to is a bug.

## Cleanup

```
verify down      # removes .verify/tmp and .verify/results; keeps .verify/evidence
```

Each run disposes its own sandbox even when a test fails. `down` exits 1 and lists any Electron or Playwright process whose command line contains this worktree: kill only the pids you started. Do not kill by process name: Louis's own Injust Release and other sessions run on this Mac.

## Limits

- The window is invisible and its size is the Playwright default; `app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setSize(720, 560))` tests the smallest layout.
- Audio is muted (`--disable-audio-output`): playback is proven by the player's state, not by sound.
- Drag and drop from Finder is not possible; `files` specs fake a drop with `DataTransfer` (see `dropFile` in `tests/e2e/songs.spec.ts`).
- Dates depend on the frozen clock. Pass `{ now }` to `launch` to move it.
- Full regression is `npm run e2e` (builds, then runs every spec): use `verify` for a targeted path, `npm run e2e` before commit.
