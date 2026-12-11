# Welcome and first run

The first time the app opens on an empty database it shows Welcome instead of What's next: where the song folders are, the language, and Start.

## Sub-features

- `welcome-page` `Plan your releases and keep every song's files in reach, without moving any of them.` with the question `Where are your files?`.
- `welcome-folders` the suggested folders (Music › Injust and Nextcloud › Injust, when they exist) listed under `Library folders`, `Already in your library`; `Add another folder…`, `Choose a folder…`; `Music › Injust and Nextcloud › Injust weren't found.` when none exist.
- `welcome-language` the `Language` choice (follow macOS, English, Français).
- `welcome-start` the `Start` button completes the first run and opens What's next; the promise line `Nothing in these folders is ever moved, renamed or changed.`

## How to get to it (user POV)

- Open the app on a database that has never completed the first run. There is no other way in: a finished first run redirects `#/welcome` to What's next.
- Credits and licences stays reachable during the first run.

## Driving it with Playwright

Preconditions: a new sandbox; `mainWindow(app, { onboard: false })` stops on Welcome (the default helper completes the first run).

- **Welcome.** `getByText('Where are your files?')`, `getByRole('button', { name: 'Start' })`.
- **Folders.** answer the folder dialog with `answerDialogs(app, [folder])` and click `Add another folder…` or `Choose a folder…`; the folder appears in the list.
- **Start.** click `Start`: heading `What's next` and the empty text `Bring in your song folders, then add the release you're working on.`
- **Stored result.** `call(page, 'show-session', {})` returns `onboarded: true`; the library folders are in `library_roots`.

## Gotchas

- `tests/e2e/onboarding.spec.ts` covers the suggested folders: they only appear when `~/Music/Injust` and `~/Nextcloud/Injust` exist under the sandbox HOME.
- Never create those folders under the real home.
