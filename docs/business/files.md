# Files

> The app **links** files. It never copies, moves, renames, modifies, trashes or deletes them. Removing a link, a song, a stage, a step or a release removes only rows in the app's database.

- **F1** The app never writes outside its own data folder, except the backups and exports described in [data.md](data.md). **No channel accepts a path the app writes to**: every path that comes from the window (a dialog result, a drop, a suggestion, a Find candidate) is only canonicalised, stat'd, listed and read. — `choose-paths` (read purposes only), ESLint `no-restricted-imports`, `no-restricted-syntax` and `no-restricted-globals` (write APIs, `node:sqlite`, `node:module`, dynamic imports, `require` and `getBuiltinModule` only in `Infrastructure/{Persistence,Backup,System}`), `ReadOnlyLint.test.ts`, `ReadOnlyLibrary.test.ts`
- **F2** A link is attached to exactly one **song, stage, release or plan step**. Deleting that song, stage, release or step deletes its links, never the files. — `FileLink`, `LinkTarget`, CHECK and FKs `ON DELETE CASCADE` on `file_links`
- **F3** Kinds and where they can be attached. Any other combination is refused (`file.kind_not_allowed`). — `FileKindPolicy`, `FileLink::create()`, `FileLink::reclassify()`, `FileLink::retarget()`, `KindNotAllowedHere`

  | Kind | Song | Stage | Release | Plan step |
  |---|---|---|---|---|
  | Folder | ✓ | | ✓ | |
  | Logic project | ✓ | ✓ | | |
  | Voice memo | ✓ | ✓ | | |
  | Demo | ✓ | ✓ | | |
  | Mix | ✓ | ✓ | | ✓ |
  | Master | ✓ | | | |
  | Stems | ✓ | ✓ | | |
  | Artwork | | | ✓ | ✓ |
  | Visual | ✓ | | ✓ | ✓ |
  | Lyrics | ✓ | ✓ | | |
  | Notes | ✓ | ✓ | ✓ | ✓ |
  | Other | ✓ | ✓ | ✓ | ✓ |
- **F4** When linking, the kind is **inferred** from the path and can be changed later. When the inferred kind is not allowed on the target, it falls back to **Other**. Names are compared in lower case after NFC normalisation.
  - A directory ending in `.logicx` is a Logic project; an app or plug-in bundle (`.app`, `.bundle`, `.framework`, `.plugin`, `.component`, `.vst`, `.vst3`, `.kext`, `.pkg`, `.mpkg`, `.prefPane`, `.workflow`, `.action`, `.saver`, `.appex`, `.xpc`) is Other; any other directory is a folder.
  - Audio (AIFF and CAF included), checked in this order: a name containing "master" is a master; "stem" is stems; "mix" is a mix; a name starting with "Nouvel enregistrement" or "New Recording", or an `.m4a` inside a folder named "Enregistrement…", "Voice Memos" or "Mémos vocaux", is a voice memo; anything else is a demo.
  - Images (previewable or not): a name containing "artwork", "cover" or "pochette" is artwork; any other image is a visual.
  - Markdown and documents: a name or parent folder containing "paroles" or "lyrics" is lyrics; any other `.docx`, `.md`, `.txt`, `.pdf` or `.pages` is notes.
  - Everything else (spreadsheets, MIDI, scripts, unknown types) is Other.
  — `FileKindPolicy::infer()`, `FileType`
- **F5** Paths are **canonical**: the real path from the native `realpath` (which gives the case stored on disk), in **NFC**, without a trailing slash. Nextcloud stores names in NFD; macOS finds them from the NFC path. Paths then compare by exact string, case-sensitively, with no locale rules. Inside a library root a link stores only its root and its path relative to it (`.` for the root itself); outside every root it stores its absolute path. The absolute path of a rooted link is always derived from its root. — `NodeFileSystem::canonical()`, `LinkLocation`, `LibraryPath`, CHECKs on `file_links`
- **F6** The same file twice on the same target is skipped (`already_linked`, or `file.already_linked` when relinking). The same file can be linked to several targets. A path that cannot be read is skipped (`not_found`). — `LinkWriter`, `RelinkFileHandler`, `AlreadyLinked`, unique index `file_links_location_per_target`
- **F7** A link is **missing** when its path cannot be read when it is shown. The check is cached for at most **30 s** and redone when the window gets focus and after any command that touches links or roots. A missing link is flagged and kept, never removed automatically. — `CachedFileProbe`, `LinkReader`, `FileLinkViews`
- **F8** **Relink** points a link to another path and keeps its id, kind, label, version and target; its location is recomputed (rooted or absolute). When the link is its release's cover and the new path is not a previewable image (a `.psd`, a folder…), the cover is cleared (R7), like a kind change does (F11). **Find** proposes paths with the same name (NFC, case-insensitive), and the same kind of entry (file or folder), under the link's root, or under the nearest existing folder of its old path when it has no root or the root is gone. It walks breadth-first, at most **6** levels deep and **20 000** entries, skips hidden folders and the backup folder, matches packages (`.logicx`, `.band`, …) by name without entering them, and returns at most **20** candidates, saying when there were more. After a relink to another folder, the other missing files shown on the page that were in the same old folder are proposed at the same names in the new folder; they are relinked one by one, only when Louis confirms, and those that are not there are reported. — `FileLink::relink()`, `RelinkFileHandler`, `LinkChoices`, `Release::recheckCover()`, `LocateMissingFileHandler`, `FolderWalker`, `relinkSiblings` (renderer)
- **F9** Only **linked** files are served to the window, by link id (`injust-media://link/<id>`), and only playable audio (WAV, MP3, M4A/AAC, FLAC, Ogg/Opus) and previewable images (PNG, JPEG, WebP, GIF). Anything else linked is refused (415); an unknown id, a missing file, a path, another host or a traversal gets 404. Range requests are answered with 206 (or 416). The app page may read the bytes too (level matching), and no other origin may. AIFF and CAF are not played in the app: they open in the default app. A linked path that has become a **symbolic link** since it was linked is refused like a missing file (404, `lstat`), so the type allowlist always applies to the file actually served. — `MediaProtocol`, `MediaRequest`, `RangeResponse`, `OpenLinkedMediaHandler`, `NodeMediaSource`, `FileType`
- **F10** **Open** uses the default app, for allowlisted file types only: folders (Finder), Logic projects (Logic Pro), audio, images, Markdown (in **Obsidian** when the file is inside a vault, a folder holding `.obsidian`, and Obsidian is installed), documents, spreadsheets and MIDI. App bundles, installers, scripts and unknown types can only be **shown in Finder** (`file.not_openable`). The type is judged from what is on disk at that moment, never from the stored link alone: main resolves the path again (`realpath`), stats it, and refuses when it is gone, when it is no longer a folder (or now is one) as it was when linked, or when the real path's type differs from the link's or is not openable. So a folder swapped for an executable, or for a symlink to an app, is not opened. The real path is what macOS (or Obsidian) receives. File views take their type from the same live facts, so their Open action disappears in those cases. Show in Finder works for every link that exists. — `FileType`, `ResolveLinkedFileHandler`, `LinkReader`, `openLinkedFileChannel`, `revealLinkedFileChannel`, `NotOpenable`, `CannotOpenFile`, `PathNotFound`
- **F11** Unlinking clears the release cover (R7) and the song's final master (S7) that pointed to the link. Changing a link's kind clears them too when the link no longer qualifies: a final master that is no longer a master, a cover that is no longer artwork or a visual. The aggregates decide (`Song::recheckFinalMaster()`, `Release::recheckCover()`), for a kind change and for a relink (F8). — FKs `ON DELETE SET NULL`, `EditFileLinkHandler`, `RelinkFileHandler`, `LinkChoices`

## Library roots

- **L1** A **library root** is a named folder: a unique name (1–60 characters after trimming, compared without case) and a unique existing directory. Roots **cannot be nested** in either direction. — `LibraryRoot`, `LibraryRoots`, `AddLibraryRootHandler`, `MoveLibraryRootHandler`, `RenameLibraryRootHandler`, `EmptyRootName`, `DuplicateRootName`, `DuplicateRootPath`, `NestedLibraryRoot`, `NotADirectory`
- **L2** A link inside a root stores its path relative to that root. **Moving the root** to a new folder changes one row and re-points all of its links at once. — `MoveLibraryRootHandler`, `LibraryRoot::moveTo()`, `LinkLocation::resolve()`
- **L3** Adding a root converts the absolute links inside it to links relative to it. — `AddLibraryRootHandler`, `FileLink::rebase()`
- **L4** Removing a root converts its links to absolute paths. Nothing is deleted. — `RemoveLibraryRootHandler`, `FileLink::rebase()`, FK `ON DELETE RESTRICT`
- **L5** `Music/Injust` and `Nextcloud/Injust` under the user's home folder (`os.homedir()`, which follows `$HOME`) are **suggested** when they exist and overlap no root yet. Nothing is added without confirmation. — `ShowLibraryHandler`

## Import

- **I1** **Import song folders** reads the **direct subfolders** of the chosen folder. It skips hidden folders, packages (`.logicx`, `.band`, `.app`, `.bundle`, …) and the backup folder (B2), and lists at most **500** subfolders, in French alphabetical order with numbers compared as numbers. It only lists and reads. — `PreviewSongFolderImportHandler`, `SongFolderScanner`
- **I2** Each subfolder is classified, in this order:
  - **unreadable**: it cannot be listed;
  - **already imported**: a song already links this folder, or, for a variant, its Logic project;
  - **matched**: a song without a folder link has the same title, ignoring case, accents and punctuation;
  - **variant**: the name is "<another song folder> - <suffix>", for example "Don't know how to live my life - mix test" (the longest such folder wins). Its Logic project is linked to that folder's song, with the folder name as label;
  - **song**: it holds a `.logicx` package, a `.musicapps-project-folder` marker, or audio files (directly or in `Bounces/`);
  - **collection**: it holds none of those, but some of its subfolders are song folders. It is offered as a separate import of that folder;
  - otherwise **empty**.
  New songs, matched folders and variants are selected by default.
  — `SongFolderClassifier`, `ImportCatalogues`
- **I3** Import is **idempotent**. The selection is scanned again by the same planner as the preview (the preview is not trusted). Folders already imported are counted and skipped, matched folders are linked to the existing song without creating one, and links that already exist are not added again. — `ImportSongFoldersHandler`
- **I4** Each new or matched song gets links to:
  - the **folder**;
  - its **newest Logic project** (by the newest `Alternatives/*/ProjectData`, else the package date);
  - its **newest audio bounce** from `Bounces/`, else from the folder itself. `Audio Files/` and package contents are ignored. When two bounces are less than **120 s** apart, lossless (WAV, AIFF, CAF, FLAC) wins. The kind and version come from the name (F4, S8).
  A new song starts with **Ideation in progress** (S3).
  Every planned path is **canonicalised** before it is linked (F5, the native `realpath` + NFC), like any other link: a bounce reached through a symbolic link is linked at the real file's path, and a planned entry whose real file is gone or is of another type than its name says (an "audio" name pointing to a text file, a folder that is a file) is not linked. The links are created by the same `LinkWriter` as Link files (F4, F6), inside the import's transaction.
  — `SongFolderImportPlanner`, `NewestFiles`, `FileKindPolicy`, `MasterVersion`, `CachedFileProbe`, `LinkWriter::write()`, `ReadablePaths`
- **I5** The song **title** is the folder name, trimmed, with spaces collapsed and a leading track number ("01 - ", "1. ", "07_") removed, up to 120 characters. — `FolderTitle`
- **I6** The import reports the counts: created, matched, already imported, variants, skipped (collections and empty folders), links added, and the ids of the new songs. Failures (an unreadable folder, a variant whose base song is neither imported nor selected) are listed with a reason and do not stop the import. — `ImportReportView`, `ImportSongFoldersHandler`
- **I7** **Link suggestions** walk a root (at most **4** levels and **50 000** entries; hidden folders, `.obsidian`, packages and the backup folder skipped) and propose, **never apply**:
  - a folder named "<release title>" or "<release title> Release" → a folder link on that release;
  - images inside it → visuals, or artwork when the name says artwork, cover or pochette;
  - audio whose name contains "master" and whose words start with a song title (the longest title wins) → a master link on that song, with its version.
  Names are compared word by word, ignoring case, accents and punctuation. Paths already linked to that target are not proposed.
  — `LinkSuggester`, `ScanLinkSuggestionsHandler`, `FolderWalker`
- **I8** Suggestions are applied only after Louis selects them, and are checked again when applied (F3, F6). — `AcceptLinkSuggestionsHandler`, `LinkWriter`
- **I9** An import can be **undone** right after it, from its report or its toast: the songs it created are deleted (and taken off any release they were added to since), and the links it added to songs that already existed are removed. Songs or links already deleted in the meantime are skipped. It is one change, and nothing on disk is touched. The report therefore carries the ids of the songs created and of the links added. Songs are deleted exactly as S6 deletes them. — `UndoSongFolderImportHandler`, `SongRemoval`, `undoSongFolderImportChannel`, `ImportReportView.linkIds`

## The Library page

- **Library folders** lists each root with its name, its path (`~` for the home folder), its linked files and how many of them are missing. Each row offers **Change location…** (L2), **Show in Finder**, and in its `⋯` or right-click menu Rename… and **Remove from library…**, which asks first and says that the links keep working with full paths (L4). A root that is not found reads "Not found at ~/Nextcloud/Injust. 214 linked files wait for it." and offers **Locate the folder…** instead. A line under the list counts the files linked outside every root, when there are any. With no root, the page offers **Add a library folder** alone. — `LibraryPage`, `RootRow`, `useLibraryRoots`, `showLibraryRootChannel` (Show in Finder, by root id only)
- **Add a library folder** chooses a folder in the system dialog, then asks for its name, suggesting the name of its parent folder ("Nextcloud" for `~/Nextcloud/Injust`; the folder's own name when that one is taken, then a number). The toast says how many existing links now follow it (L3). The same dialog opens from **Add this folder to the library…** on a file linked by its full path, and from the toast that reports such a link. — `RootNameDialog`, `rootNameFor()` in `library/roots.ts`
- While a root is not found, a **banner** under the title strip says so on every page, with its link count and **Locate the folder…** (L2); **Hide** hides it until the app restarts. — `LibraryBanner`
- **Import song folders** opens the import sheet; **Find files to link** offers one **Look in …** button per root that exists.

## The import sheet

- It opens from the Library page, from Songs, from the first-run state of What's next and from File › Import Song Folders… (⇧⌘I), on the root named Music (or the first root that exists), or on a folder to choose when there is none. **Choose another folder…** reads any other folder. It reads the folder once (a scan) and lists, by group, New songs, Matched to your songs, Versions of another folder, Collections, Already imported and Skipped (empty or unreadable), each with its count (I2). A new song shows its newest Logic project with its date and its newest bounce with its kind and version (I4); a matched folder names the song and what will be linked; a variant names the song its Logic project goes to. The selectable groups start as I2 says and have Select all / Select none. **Import this collection** reads that subfolder, with a link back to the parent folder. **Import n folders** is disabled at 0. ↑ and ↓ move between the checkboxes and Space ticks one, here and when finding files to link. Nothing in the chosen folder is written, whatever is imported. — `ImportWizard`, `library/importGroups.ts`, `moveBetweenChecks()` in `ui/roving.ts`
- The **report** says "Imported. Nothing in your folders was changed." and gives the five counts (new songs, matched, versions, files linked, already imported) as a list of terms, never a joined sentence, then the folders that were not imported with their reason (I6). It offers **Undo import** (I9), **Find files in Nextcloud** (the root named Nextcloud, or another root than the one imported) and **Show the new songs**, which opens Songs on Ideas with the new rows tagged "New" for the rest of the session. A toast repeats the counts with Undo. — `ImportWizard`, `isFreshSong()` in `useImportWizard`

## Finding files to link

- **Look in …** scans that root once (I7) and lists the proposals grouped by the release (with its type) or the song they are for, each with its kind (Folder, Master 3, Artwork, Visual), the reason it was found ("Named like the release", "Its name starts with the song", "Named as artwork", "In the release folder") and its folder. Everything starts selected except the older masters of a song when a newer one is proposed. **Link n files** applies only the selection (I8). When a song now has several masters and no final one, the toast says so and offers to open the song. — `LinkSuggestionsDialog`, `library/suggestions.ts`

## Files on a song page

- The song's **files** column merges the links of the song and of its stages, grouped in this order: Masters, Mixes, Demos, Voice memos, Stems, Logic project, Song folder, Lyrics, Notes, Visuals, Other. A link on a stage carries the stage's name; a link added in this session carries "New"; masters are listed by version (S8), named "Master 2", and the final one is circled and tagged "Final". Masters always have their heading, with "No master yet. It goes on the Mastering stage when it arrives." when there is none. — `SongFiles`, `songFiles()` in `songs/files.ts`, `isFreshLink()` in `useLinkFiles`
- Each file has one visible action: the disc plays playable audio, a master adds **Compare with mix**, a missing file offers **Locate…** (F8), a file whose library folder is gone offers Open Library, and the others open in their app or show in Finder (F10). The menu adds Play as B, Copy path, Mark as final master, Change kind… (only the kinds its target takes, F3), Rename… (the label; empty shows the file name), Set version… (masters, mixes, demos), **Attach to a stage…** or **Attach to the song** and Unlink. Attaching links the same path to the new target with the same kind, label and version, then unlinks the old link; a missing file or a master (F3) cannot be attached to a stage. — `useFileActions`, `EditLinkDialog`, `AttachLinkDialog`, `files/kinds.ts`
- **Drops**: files dropped on the page link to the song (the kind is inferred, F4), on a stage row to that stage, and on the Mastering row to the song as masters. The target is outlined while files are over it, with "Nothing is copied or moved." — `useDropTarget`, `SongPage`, `StageRow`

## The player

- The player is docked under the page while something is loaded and keeps playing across pages. Any disc plays its file in slot **A**. **Compare with mix** loads the song's newest playable mix (highest version, then the newest link) in A and the master in **B**, then plays B; "Play as B" loads any playable file in B. Switching between A and B (the toggle, or `a` and `b`) keeps the position. Space plays or pauses and ←/→ move 5 seconds, when no row or field has the focus. A file that cannot be played offers to open it in its default app. — `usePlayer`, `AppTransport`
- **Match levels** measures the loudness (RMS of every sample, all channels) of each slot once per link, by reading the linked file through the media protocol (F9), and turns the louder slot down by the difference so that A and B compare at the same level: "B is 6.0 dB louder. It’s turned down while you compare." (rounded to a tenth of a decibel; under 0.05 dB the two are "at the same level"). Nothing is changed in the files. — `player/loudness.ts`, `usePlayer`

