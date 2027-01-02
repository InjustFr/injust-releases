# App shell: window, sidebar, menus, shortcuts

The frame around every page: the sidebar, the title strip, the application menus, the keyboard shortcuts, toasts with Undo, confirmation dialogs, the player dock, and the pages that are not part of a feature (not found, credits and licences).

## Sub-features

- `sidebar` links What's next (with a red `N late` count), Releases, Songs, Publishing, Library, and Settings at the bottom; the app name `injust` at the top.
- `coming-out` the `Coming out` list in the sidebar: one entry per dated release (`Fri 30 Jul, in 29 days`, `N late`), `Nothing scheduled.` when empty, and a `+` / `New release` button.
- `title-strip` the Back and Forward buttons; page-level buttons live on the right of the strip (`Add song`, `Change release date`, `Add a post`, `More actions`).
- `rail` the sidebar collapses to a rail of icons below 64 rem wide or when hidden by the shortcut; the minimum window is 720 x 560.
- `skip-link` `Skip to content`.
- `keep-focus` the keyboard focus after a control goes away: the next row or control after a delete, the opener after a dialog or an `Undo`, the main column (`#main`) after a page change. Unavailable buttons (`Forward`, `Undo import` once used) can still be tabbed to and do nothing.
- `app-menu` Injust Release: About, Settings…, Services, Hide, Hide Others, Show All, Quit.
- `file-menu` Add Song, New Release…, Import Song Folders…, Link Files… (enabled only on a song or release page), Import Stats Files…, Back Up Now, Export Data…, Restore From Export…, Close Window.
- `edit-menu` Undo, Redo, Cut, Copy, Paste, Select All, Find….
- `view-menu` What's next, Releases, Songs, Publishing, Library, Actual Size, Zoom In, Zoom Out, Full Screen.
- `window-menu` Minimize, Zoom, Bring All to Front.
- `help-menu` Keyboard Shortcuts, Credits and licences, Open Data Folder, Show Log File.
- `shortcuts-sheet` the `Keyboard shortcuts` dialog: groups Everywhere, Player, Focused stage, step or post row, Tracklist, Lists, and the Footage, Stats, Series, Release sheet and Idea review groups.
- `shortcuts-global` ⌘1 to ⌘5 pages, ⌘, Settings, ⌘N Add song, ⇧⌘N New release, ⇧⌘I Import song folders, ⌘L Link files, ⇧⌘B Back up now, ⌘[ Back, ⌘] Forward, ⌃⌘S hide or show the sidebar, ⌘F or / find on this page, n add to this page, ? or ⌘/ shortcuts, Esc close the open dialog or menu, ⌘⌥1 to ⌘⌥4 release or Publishing tabs.
- `shortcuts-rows` on a focused row: Up and Down move, Space done or to do, p in progress, s skip or reopen, Enter open details, r rename, l link files, m move a post, Backspace remove a custom step or stage, ⌥Up and ⌥Down reorder.
- `toast` the notifications region: a message with an optional `Undo` and a dismiss button; every command has one.
- `confirm` alert dialogs with the safe button focused (Cancel); one per destructive action, listed with their feature.
- `release-day` the `<title> is out.` dialog on What's next (see Releases).
- `not-found` `This page doesn't exist` with `Go to What's next`, for any unknown address.
- `credits-page` `Credits and licences`: fonts and libraries with their licence buttons, Electron licence, Chromium licences, the no-AI-images statement.
- `drop-zone` dropping files from Finder on a song, release, stage or step page links them; `Drop to link N files to <target>`, `Nothing is copied or moved.`
- `context-menus` right-click on a row opens a native menu with the same entries as its `More actions` button.

## How to get to it (user POV)

- Sidebar links, the View menu, ⌘1 to ⌘5, or a hash address (`#/next`, `#/releases`, `#/releases/<id>?tab=plan|files|sheet&plan=phases`, `#/songs`, `#/songs/<id>`, `#/publishing?tab=footage|stats|series`, `#/library`, `#/settings`, `#/credits`).
- Credits and licences: Help menu, Settings › About › `Credits and licences ›`.
- Shortcuts sheet: ?, ⌘/, Help › Keyboard Shortcuts, Settings › About › `Keyboard shortcuts ›`.
- Sidebar rail: ⌃⌘S, or narrow the window.
- Not found: any other address.
- While the first run is not finished every address except Welcome and Credits redirects to Welcome.

## Driving it with Playwright

Preconditions: the `tour.verify.ts` script, test 1, does all of this on a first-run sandbox.

- **Pages.** `clickMenuItem(app, 'CmdOrCtrl+2')` (and 1, 3, 4, 5, `,`): the level-1 heading changes to the page name.
- **Sidebar.** `getByRole('navigation', { name: 'Navigation' })` holds the links; `Coming out` text and `Nothing scheduled.` on an empty app.
- **Back and Forward.** `getByRole('button', { name: 'Back' })` and `Forward`.
- **Rail.** `page.keyboard.press('Control+Meta+s')` with `#main` focused: one `.shell--rail` element; pressing again removes it.
- **Shortcuts sheet.** focus `#main`, press `?`: `getByRole('dialog', { name: 'Keyboard shortcuts' })`. Esc closes it.
- **Menus.** `clickMenuItem(app, '<accelerator>')` for items that have one; `clickMenuLabel(app, '<label>')` from `tests/e2e/support/stats.ts` for the others. Native menus are not visible to screenshots.
- **Toast.** `getByTestId('toast')`, its `Undo` button.
- **Not found.** `#/nope`: heading `This page doesn't exist`, button `Go to What's next`.
- **Credits.** heading `Credits and licences`; many `Licence` buttons.

## Gotchas

- Window size: the e2e window is 1280 wide, so the full sidebar shows; `app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setSize(720, 560))` gives the narrow rail layout.
- The sidebar toggle has no button, only the shortcut; the tooltip text `Hide sidebar` is not a clickable control in the e2e window.
- `Link Files…` is disabled outside song and release pages: `Menu.getApplicationMenu()?.getMenuItemById('link-files')?.enabled`.
- Right-click menus are native: they are not in the DOM. The e2e specs replace `Menu.buildFromTemplate` to choose an entry; the tour does not drive them.
- Dev-only menu items (Reload, Developer Tools) are absent in the e2e app.
