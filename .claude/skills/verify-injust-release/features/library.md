# Library: folders, import and file suggestions

The folders where Louis's songs live. Links are stored relative to these folders, so a moved folder is fixed once. From here he imports song folders as songs and asks for files to link.

## Sub-features

- `library-roots` the `Library folders` list: each folder with its short path (`~/Music/Injust`), its name, `N linked files`, `, N missing`, `Show in Finder`; `outside` note for files linked by full path.
- `library-add` `Add a library folder` opens a native chooser, then the `Name this folder` dialog (`Name`, `Shown in paths, like "Nextcloud › Archive".`, `Add folder`); toast `Added <name>.`
- `library-root-menu` a folder's `More actions`: `Rename…` (dialog `Rename <name>`), `Change location…`, `Remove from library…` (alert `Remove <name> from the library?`, links keep their full paths).
- `library-missing` `Not found at <path>. N linked files wait for it.` with `Locate the folder…`; toast `<name> found again. N linked files follow it.`
- `library-banner` the status banner on every page `<name> isn't at <path> anymore. N linked files point there.` with `Locate the folder…` and `Hide`.
- `import-wizard` `Import song folders…` and the `Import song folders` dialog: `Folder`, `Choose another folder…`, groups `New songs`, `Matched to your songs`, `Versions of another folder`, `Collections` (`Import this collection`), `Already imported`, `Skipped`; rows with the Logic project and bounce found; per-row checkboxes, `Select none`, `Import N folders`.
- `import-report` `Imported. Nothing in your folders was changed.` with counts, `Show the new songs`, `Find files in <root>`, `Undo import` (toast `Imported N songs and linked N files.`); failures `N folders weren't imported`.
- `link-suggestions` `Find files to link` and `Look in <name>`: the dialog `Files in <root> for your songs and releases` with groups, reasons (`Named like the release`, `Its name starts with the song`, `Named as artwork`), `Link N files`, `chooseFinal` note; `Add a library folder first` when none.
- `library-empty` `Add the folders where your songs live, such as Music › Injust and Nextcloud › Injust.`

## How to get to it (user POV)

- Sidebar `Library`, ⌘5, View › Library, `#/library`.
- Import: the Library and Songs buttons, File › Import Song Folders…, ⇧⌘I, the empty Songs page.
- Suggestions: the Library page, `Find files in <root>` on the import report.
- Settings › `Library folders` › `Open Library`; `Open Library` on a missing-file notice.

## Driving it with Playwright

Preconditions: `LibraryFixture.build(sandbox.home)` from `tests/support/LibraryFixture` creates `Music/Injust` with song folders under the sandbox home.

- **Add.** `answerDialogs(app, [library.music])`, `Add a library folder`, dialog `Name this folder` › `Add folder`: toast `Added Music.`; `getByRole('listitem').filter({ hasText: '~/Music/Injust' })` shows `0 linked files`.
- **Menu.** that item's `More actions`: `Rename…`, `Remove from library…`.
- **Import.** `Import song folders…`; dialog regions `New songs`, `Matched to your songs`, `Versions of another folder`, `Collections`, `Skipped`; `Import 5 folders` → text `Imported. Nothing in your folders was changed.` → `Show the new songs` lands on `#/songs?state=idea`.
- **Missing.** `renameSync(library.music, ...)`, `windowRefocused(app)`: `getByRole('status')` banner with `isn't at`; `Locate the folder…`.
- **Suggestions.** `Look in Music` opens `/^Files in .* for your songs and releases$/`.
- **Stored result.** `SELECT name, path FROM library_roots`; imported songs in `songs`, links in `file_links`; the folders' size and mtime unchanged.

## Gotchas

- Hidden folders and files inside Logic projects are never listed; only the first 500 folders are read.
- Import never writes into the folders; `Undo import` removes only the songs it created.
- The banner needs a focus event after the folder moves.
- The real `~/Music` is never used: HOME is the sandbox.
