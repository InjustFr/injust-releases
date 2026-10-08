# Files

> The app **links** files. It never copies, moves, renames, modifies, trashes or deletes them. Removing a link, a song, a stage, a step or a release removes only rows in the app's database.

- **F1** The app never writes outside its own data folder, except the backups and exports described in [data.md](data.md). **No channel accepts a path the app writes to**: every path that comes from the window (a dialog result, a drop, a suggestion, a Find candidate) is only canonicalised, stat'd, listed and read. — `choose-paths` (read purposes only), ESLint `no-restricted-imports` (write APIs only in `Infrastructure/{Persistence,Backup,System}`), `ReadOnlyLibrary.test.ts`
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
- **F8** **Relink** points a link to another path and keeps its id, kind, label, version and target; its location is recomputed (rooted or absolute). **Find** proposes paths with the same name (NFC, case-insensitive), and the same kind of entry (file or folder), under the link's root, or under the nearest existing folder of its old path when it has no root or the root is gone. It walks breadth-first, at most **6** levels deep and **20 000** entries, skips hidden folders and the backup folder, matches packages (`.logicx`, `.band`, …) by name without entering them, and returns at most **20** candidates, saying when there were more. After a relink to another folder, the other missing files shown on the page that were in the same old folder are proposed at the same names in the new folder; they are relinked one by one, only when Louis confirms, and those that are not there are reported. — `FileLink::relink()`, `RelinkFileHandler`, `LocateMissingFileHandler`, `FolderWalker`, `relinkSiblings` (renderer)
- **F9** Only **linked** files are served to the window, by link id (`injust-media://link/<id>`), and only playable audio (WAV, MP3, M4A/AAC, FLAC, Ogg/Opus) and previewable images (PNG, JPEG, WebP, GIF). Anything else linked is refused (415); an unknown id, a missing file, a path, another host or a traversal gets 404. Range requests are answered with 206 (or 416). The app page may read the bytes too (level matching), and no other origin may. AIFF and CAF are not played in the app: they open in the default app. — `MediaProtocol`, `MediaRequest`, `RangeResponse`, `OpenLinkedMediaHandler`, `NodeMediaSource`, `FileType`
- **F10** **Open** uses the default app, for allowlisted file types only: folders (Finder), Logic projects (Logic Pro), audio, images, Markdown (in **Obsidian** when the file is inside a vault, a folder holding `.obsidian`, and Obsidian is installed), documents, spreadsheets and MIDI. App bundles, installers, scripts and unknown types can only be **shown in Finder** (`file.not_openable`). Show in Finder works for every link that exists. — `FileType`, `ResolveLinkedFileHandler`, `openLinkedFileChannel`, `revealLinkedFileChannel`, `NotOpenable`, `CannotOpenFile`, `PathNotFound`
- **F11** Unlinking clears the release cover (R7) and the song's final master (S7) that pointed to the link. Changing a link's kind clears them too when the link no longer qualifies: a final master that is no longer a master, a cover that is no longer artwork or a visual. — FKs `ON DELETE SET NULL`, `EditFileLinkHandler`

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
- **I3** Import is **idempotent**. The selection is scanned again (the preview is not trusted). Folders already imported are counted and skipped, matched folders are linked to the existing song without creating one, and links that already exist are not added again. — `ImportSongFoldersHandler`
- **I4** Each new or matched song gets links to:
  - the **folder**;
  - its **newest Logic project** (by the newest `Alternatives/*/ProjectData`, else the package date);
  - its **newest audio bounce** from `Bounces/`, else from the folder itself. `Audio Files/` and package contents are ignored. When two bounces are less than **120 s** apart, lossless (WAV, AIFF, CAF, FLAC) wins. The kind and version come from the name (F4, S8).
  A new song starts with **Ideation in progress** (S3).
  — `NewestFiles`, `FileKindPolicy`, `MasterVersion`, `CachedFileProbe`
- **I5** The song **title** is the folder name, trimmed, with spaces collapsed and a leading track number ("01 - ", "1. ", "07_") removed, up to 120 characters. — `FolderTitle`
- **I6** The import reports the counts: created, matched, already imported, variants, skipped (collections and empty folders), links added, and the ids of the new songs. Failures (an unreadable folder, a variant whose base song is neither imported nor selected) are listed with a reason and do not stop the import. — `ImportReportView`, `ImportSongFoldersHandler`
- **I7** **Link suggestions** walk a root (at most **4** levels and **50 000** entries; hidden folders, `.obsidian`, packages and the backup folder skipped) and propose, **never apply**:
  - a folder named "<release title>" or "<release title> Release" → a folder link on that release;
  - images inside it → visuals, or artwork when the name says artwork, cover or pochette;
  - audio whose name contains "master" and whose words start with a song title (the longest title wins) → a master link on that song, with its version.
  Names are compared word by word, ignoring case, accents and punctuation. Paths already linked to that target are not proposed.
  — `LinkSuggester`, `ScanLinkSuggestionsHandler`, `FolderWalker`
- **I8** Suggestions are applied only after Louis selects them, and are checked again when applied (F3, F6). — `AcceptLinkSuggestionsHandler`, `LinkWriter`

## Files on a song page

- The song's **files** column merges the links of the song and of its stages, grouped in this order: Masters, Mixes, Demos, Voice memos, Stems, Logic project, Song folder, Lyrics, Notes, Visuals, Other. A link on a stage carries the stage's name; a link added in this session carries "New"; masters are listed by version (S8), named "Master 2", and the final one is circled and tagged "Final". Masters always have their heading, with "No master yet. It goes on the Mastering stage when it arrives." when there is none. — `SongFiles`, `songFiles()` in `songs/files.ts`, `isFreshLink()` in `useLinkFiles`
- Each file has one visible action: the disc plays playable audio, a master adds **Compare with mix**, a missing file offers **Locate…** (F8), a file whose library folder is gone offers Open Library, and the others open in their app or show in Finder (F10). The menu adds Play as B, Copy path, Mark as final master, Change kind… (only the kinds its target takes, F3), Rename… (the label; empty shows the file name), Set version… (masters, mixes, demos), **Attach to a stage…** or **Attach to the song** and Unlink. Attaching links the same path to the new target with the same kind, label and version, then unlinks the old link; a missing file or a master (F3) cannot be attached to a stage. — `useFileActions`, `EditLinkDialog`, `AttachLinkDialog`, `files/kinds.ts`
- **Drops**: files dropped on the page link to the song (the kind is inferred, F4), on a stage row to that stage, and on the Mastering row to the song as masters. The target is outlined while files are over it, with "Nothing is copied or moved." — `useDropTarget`, `SongPage`, `StageRow`

## The player

- The player is docked under the page while something is loaded and keeps playing across pages. Any disc plays its file in slot **A**. **Compare with mix** loads the song's newest playable mix (highest version, then the newest link) in A and the master in **B**, then plays B; "Play as B" loads any playable file in B. Switching between A and B (the toggle, or `a` and `b`) keeps the position. Space plays or pauses and ←/→ move 5 seconds, when no row or field has the focus. A file that cannot be played offers to open it in its default app. — `usePlayer`, `AppTransport`
- **Match levels** measures the loudness (RMS of every sample, all channels) of each slot once per link, by reading the linked file through the media protocol (F9), and turns the louder slot down by the difference so that A and B compare at the same level: "B is 6.0 dB louder. It’s turned down while you compare." (rounded to a tenth of a decibel; under 0.05 dB the two are "at the same level"). Nothing is changed in the files. — `player/loudness.ts`, `usePlayer`

