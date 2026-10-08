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
- **F8** **Relink** points a link to another path and keeps its id, kind, label, version and target; its location is recomputed (rooted or absolute). **Find** proposes paths with the same name (NFC, case-insensitive), and the same kind of entry (file or folder), under the link's root, or under the nearest existing folder of its old path when it has no root or the root is gone. It walks breadth-first, at most **6** levels deep and **20 000** entries, skips hidden folders and the backup folder, matches packages (`.logicx`, `.band`, …) by name without entering them, and returns at most **20** candidates, saying when there were more. — `FileLink::relink()`, `RelinkFileHandler`, `LocateMissingFileHandler`, `FolderWalker`
- **F9** Only **linked** files are served to the window, by link id (`injust-media://link/<id>`), and only playable audio (WAV, MP3, M4A/AAC, FLAC, Ogg/Opus) and previewable images (PNG, JPEG, WebP, GIF). Anything else linked is refused (415); an unknown id, a missing file, a path, another host or a traversal gets 404. Range requests are answered with 206 (or 416). The app page may read the bytes too (level matching), and no other origin may. AIFF and CAF are not played in the app: they open in the default app. — `MediaProtocol`, `MediaRequest`, `RangeResponse`, `OpenLinkedMediaHandler`, `NodeMediaSource`, `FileType`
- **F10** **Open** uses the default app, for allowlisted file types only: folders (Finder), Logic projects (Logic Pro), audio, images, Markdown (in **Obsidian** when the file is inside a vault, a folder holding `.obsidian`, and Obsidian is installed), documents, spreadsheets and MIDI. App bundles, installers, scripts and unknown types can only be **shown in Finder** (`file.not_openable`). Show in Finder works for every link that exists. — `FileType`, `ResolveLinkedFileHandler`, `openLinkedFileChannel`, `revealLinkedFileChannel`, `NotOpenable`, `CannotOpenFile`, `PathNotFound`
- **F11** Unlinking clears the release cover (R7) and the song's final master (S7) that pointed to the link. Changing a link's kind clears them too when the link no longer qualifies: a final master that is no longer a master, a cover that is no longer artwork or a visual. — FKs `ON DELETE SET NULL`, `EditFileLinkHandler`

## Library roots

- **L1** A **library root** is a named folder: a unique name (1–60 characters after trimming, compared without case) and a unique existing directory. Roots **cannot be nested** in either direction. — `LibraryRoot`, `LibraryRoots`, `AddLibraryRootHandler`, `MoveLibraryRootHandler`, `RenameLibraryRootHandler`, `EmptyRootName`, `DuplicateRootName`, `DuplicateRootPath`, `NestedLibraryRoot`, `NotADirectory`
- **L2** A link inside a root stores its path relative to that root. **Moving the root** to a new folder changes one row and re-points all of its links at once. — `MoveLibraryRootHandler`, `LibraryRoot::moveTo()`, `LinkLocation::resolve()`
- **L3** Adding a root converts the absolute links inside it to links relative to it. — `AddLibraryRootHandler`, `FileLink::rebase()`
- **L4** Removing a root converts its links to absolute paths. Nothing is deleted. — `RemoveLibraryRootHandler`, `FileLink::rebase()`, FK `ON DELETE RESTRICT`
- **L5** `Music/Injust` and `Nextcloud/Injust` under the user's home folder (`os.homedir()`, which follows `$HOME`) are **suggested** when they exist and overlap no root yet. Nothing is added without confirmation. — `ShowLibraryHandler`
