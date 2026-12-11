# Release sheet and credits

The Sheet tab of a release gathers everything DistroKid and SACEM ask for, with a copy button per value, checks on what stores refuse, and the editors for the people, genres, release info and declarations behind it. Nothing is sent anywhere.

## Sub-features

- `sheet-lede` `Everything DistroKid and SACEM ask, with a copy button on each value.`, counts `N fields to fill`, `N checks`, `Nothing here is sent anywhere.`
- `sheet-distrokid` the `DistroKid` block: `Release` fields (Artist, Number of songs, Release title, Release date, Previously released, Record label, Primary genre, Secondary genre, Language, UPC, Artwork, AI-generated content) and `Tracks` (per track: Title, Version, Featured artist, Songwriters (real names), Performing rights, Producer, Performers, Mixing engineer, Mastering engineer, Explicit lyrics, Instrumental, Language, ISRC, Duration, Preview start, Audio file, Lyrics).
- `sheet-sacem` the `SACEM` block: per work Title, Subtitle, Genre, Status, Publisher, Origin, Duration, creators with Role, IPI, COAD, PHONO share, `DEP and DR follow PHONO`, Performer, Already used, Files to attach; `N works to declare online.`, `Every work of this release is declared.`
- `sheet-copy` `Copy <field>` on every value (live message `Copied: <field>`); `Nothing to copy yet.` and `DistroKid fills this one.` on empty ones.
- `sheet-edit` `Edit <field>` opens the editor that owns it (genres, release info, credits, release edit, artwork, lyrics).
- `sheet-checks` inline checks under fields (title rules, UPC check digit, language, explicit, producer and performer for Apple Music, real names, PHONO shares, preview start, lyrics lint, artwork size, colour and format, audio format and rate, duration mismatch, ISRC reuse, SACEM length and file name, IPI).
- `sheet-save` `Save as text…` writes the sheet to a file you choose; toast `Saved the sheet to <file>.`
- `sheet-declare` `Mark as declared…` / `Change the declaration day…` dialog `Declared to SACEM: <song>` (`Declared on`, `Mark as declared`, `Not declared yet`), `Add the ISWC…`, and the plan step `Tick "<step>"`; toast `Marked <song> as declared to SACEM.`
- `genres-dialog` `Genres: <release>`: `Primary genre`, `Secondary genre`, custom `Use "<text>"`; toast `Saved the genres of <release>.`
- `release-info-dialog` `Release info: <song>`: Version, Language, Explicit lyrics, Instrumental, Preview start, ISWC, Publisher, `DEP and DR follow the PHONO shares`.
- `credits-dialog` `Credits: <song>`: `Writers` (person, Lyrics, Music, PHONO share, `Set PHONO shares`), `Other credits` (Producer, Performer with instrument, Featured artist, Mixing engineer, Mastering engineer), `Add a writer`, `Add a credit`, `Credit yourself…`, `Same credits as…`, `Total N %`; toast `Saved the credits of <song>.`
- `credit-self` the dialog `Credit yourself`: roles you usually hold, `Who are you on the credits?`, `Add these roles`.
- `person-dialog` `Add a person` / `Edit <name>`: Credited name, Legal name, `This is me`, `SACEM member`, IPI, COAD; `Delete…` with the alert `Delete <name>?`.
- `lyrics` the song's lyrics editor with the lint of section labels, repeat marks, lowercase starts and singer names (on the song page).

## How to get to it (user POV)

- Release page › `Sheet` tab (⌘⌥4, `?tab=sheet`); the song page `Edit release info…` and `Edit credits…`; the release menu `Edit genres…`.
- Credits: the sheet's `Edit Producer`, `Edit Songwriters (real names)`, etc., the song page `Credits` fact, Settings › `People you credit` › `Add a person…`.
- Declaration: the sheet's SACEM block, the song page release info line, the plan step `Works declared to SACEM`.
- Save as text: the sheet button.

## Driving it with Playwright

Preconditions: `seedDemo` then `seedSheet(page, sandbox.root, ids)` (artist, two people, credits, a 3000 × 3000 cover, a master, lyrics, metadata) from `tests/e2e/support/sheet.ts`; tour test 3 does it.

- **Open.** `#/releases/<ep>?tab=sheet`: headings `DistroKid`, `SACEM`, `Release`, `Tracks`; buttons `Save as text…`, `Copy Release title`.
- **Copy.** click `Copy Release title`: text `Copied: Release title` (a live region, not a toast).
- **Editors.** `Edit Primary genre` → dialog `/^Genres:/`; first `Edit Version` → `/^Release info:/`; first `Edit Producer` → `/^Credits:/`; first `Mark as declared…` → `/^Declared to SACEM:/`.
- **Save.** `answerDialogs(app, [path])`, click `Save as text…`: toast `Saved the sheet to ...`; the file exists under `sandbox.root` and starts with the release title.
- **Stored result.** `contributors`, `song_credits`, `song_writers`, `songs` (language, explicit, iswc) tables.

## Gotchas

- Native dialogs (save) must be stubbed with `answerDialogs`.
- `Edit Version`, `Edit Producer` and similar names repeat once per track: use `.first()` or scope to the track block.
- Clipboard permission is not guaranteed in the e2e window; assert the announcement, not the pasteboard.
- Fields that DistroKid fills (UPC, ISRC) show `DistroKid fills this one.` instead of a copy.
