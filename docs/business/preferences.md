# Preferences

- **A1** **Language** is English, French or "follow macOS".
  - Following macOS uses the first preferred macOS language that is English or French, otherwise English.
  - Changing the language reloads the window and rebuilds the native menu in the new language.
  — `Preferences::speak()`, `EffectiveLanguage`, `ChooseLanguageHandler`, `chooseLanguageChannel`, `ApplicationMenu`
- **A2** **Appearance** is **Match macOS** (the default), **Light** or **Dark**. The choice drives macOS's own theme source, so the window, the native menus, the dialogs and the scrollbars follow it, and the window background has no flash at launch (`#f4f4f1` light, `#000000` dark). — `Appearance`, `Preferences::wear()`, `ChooseAppearanceHandler`, `chooseAppearanceChannel`, `ElectronAppearance`, CHECK `preferences.appearance`
- **A3** The **time zone** is always the computer's, as of app start. There is no setting: a change of the system time zone applies after a restart. — `SystemClock`
- **A4** **Onboarding** (library folders, language) is shown until it is completed once; completing it again changes nothing. Until then every page except Credits opens the **Welcome** page instead, and after it the Welcome page opens What's next. — `Preferences::completeOnboarding()`, `CompleteOnboardingHandler`, `completeOnboardingChannel`, the router guard in `router.ts`
- **A5** **Publishing settings**: a video every N days, N from 1 to 7 (**2**); posts on the day before release, on release day and on the day after, 0 to 3 each (**1**, **3**, **1**); platforms, a non-empty ordered list of distinct values among Instagram Reels, TikTok and YouTube Shorts, the first being where a video goes first (**Instagram Reels, then TikTok and YouTube Shorts**); videos per shoot outside series, 1 to 60 (**20**, V14), for the videos without a series; each series has its own number (Y1). They are Louis's process as defaults (column defaults, nothing seeded), stored with the data (exported and restored, B7). Changing them changes the computed posts and nothing else (V2). **A change of N is dated**: the new N applies from the day Louis changes it (today), and the earlier N stays on every day before, so past rhythm days, missed videos and the rotation's history do not move (V3); the earlier periods are stored with the settings (`post_rhythm_before`, each the day it ended and its N). Changing N again the same day replaces that day's change, and changing it back to the N before forgets it. — `PublishingSettings`, `PostPlatforms`, `Preferences::publishWith()`, `PublishingSettings::changedOn()`, `ConfigurePublishingHandler`, `CadenceOutOfRange`, `InvalidPlatforms`
- **A5b** **The rhythm series**: the series the rhythm feeds (Y8), or none, is stored with the preferences (`rhythm_series_id`; Performance after migration 13, none on a database restored with none), exported and restored with them (B7). It is chosen on Publishing's Series tab, not in Settings, and changing it changes the computed posts and nothing else (V2). — `Preferences::feedRhythm()`, `ChooseRhythmSeriesHandler`

## The Welcome page

- It has no sidebar and no player: the wordmark, one sentence on what the app does, then **Where are your files?**
- The folders suggested by L5 (`~/Music/Injust` named Music, `~/Nextcloud/Injust` named Nextcloud) are listed when they exist, each checked. **Add another folder…** chooses any other folder in the system dialog and lists it, named after itself (after its parent when that name is taken, then numbered). When nothing is suggested, the page says so and offers **Choose a folder…**.
- **Language** offers Follow macOS (with the language it gives), English or Français.
- **Start** adds each checked folder as a library root (L1; a refused folder shows why under its row and the page stays), completes onboarding, applies the chosen language (which reloads the window, A1) and opens What's next. Folders already added by an earlier, interrupted Start are shown as already in the library.
- The page promises, and the app keeps, that nothing in these folders is ever moved, renamed or changed (F1).
— `WelcomePage`, `library/roots.ts` (`rootNameFor`)

## The Settings page

One column, labels on the left (above the controls in a narrow window):
- **Language** (A1) and **Appearance** (A2), as cards drawn in each appearance;
- **Artist** (U1, U7, `id="artist"`, opened by the sheet's Artist and Record label fields): the artist name and the label, then the people you credit, described in [sheet.md](sheet.md);
- **Library folders**: their names and the number of linked files, with **Open Library**;
- **Publishing** (A5, `id="publishing"`, opened by Publishing › Publishing settings…): Videos "Every 2 days"; around each release, the count of videos the day before, on release day and the day after (No video, 1 video… 3 videos); the platforms as checkboxes (the last ticked one cannot be unticked); "Post first on" among the ticked ones; "Videos per shoot, outside series" (5, 10, 15, 20, 25, 30, 40, 50 or 60 videos, and the current number when it is another); then the sentence on how videos are planned. Every control saves at once with every field (`configure-publishing`), toast "Publishing settings saved." — `SettingsPublishing`, `publishing/settingsForm.ts`;
- **Backups** and **Data**, described in [data.md](data.md);
- **Super Productivity**, right after Backups: the switch Share tasks with Super Productivity, Save the plugin… and the status of the last exchanges, described in [tasks.md](tasks.md);
- **About**: the versions of the app, Electron, Chromium, Node and SQLite, and links to Credits and licences and to the keyboard shortcuts.
— `SettingsPage`

## Menus and keyboard

- The native menu is built in the effective language and rebuilt when it changes (A1). File › Link Files… (⌘L) is enabled only on song and release pages: the window tells main which page is open, and nothing else (`set-page-context`, an action that changes no data). — `ApplicationMenu`, `setPageContextChannel`
- View lists What’s Next ⌘1, Releases ⌘2, Songs ⌘3, Publishing ⌘4 and Library ⌘5, the same order and keys as the sidebar. On Publishing, ⌘⌥1–4 open the Plan, Footage, Stats and Series tabs, and `n` adds a post (a series on the Series tab); on a focused post row, Space published ↔ to do, `p` in progress, `s` skip ↔ reopen, Enter or `r` edit (a posting step opens in the plan), `m` move, ⌫ delete an added or out-of-plan post. — `ApplicationMenu`, `AppSidebar`
- Edit › Find… (⌘F) focuses the page's filter, the same as `/`. Help › Keyboard Shortcuts (⌘/) and `?` open the shortcuts sheet, which lists every shortcut by group (everywhere, player, focused stage, step or post row, tracklist, lists). Single-key shortcuts never fire while typing in a field or while a dialog or menu is open. — `ShortcutsSheet`, `shell/shortcuts.ts`, `AppShell`
- The window's position and size are remembered between launches (`window-state.json` in the data folder) and kept on a visible screen. — `MainWindow`, `WindowBounds`, `JsonWindowStateStore`
- Each kind of file dialog (link files, Logic project, relink, library root, import folder, stats files, footage folder, backup folder, restore from export) opens in the folder that held the last thing picked with it, remembered between launches (`dialog-folders.json` in the data folder). The folder is only offered to the dialog, never read or written. — `ElectronDialogs`, `JsonDialogFolderStore`
