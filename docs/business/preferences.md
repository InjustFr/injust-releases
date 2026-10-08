# Preferences

- **A1** **Language** is English, French or "follow macOS".
  - Following macOS uses the first preferred macOS language that is English or French, otherwise English.
  - Changing the language reloads the window and rebuilds the native menu in the new language.
  — `Preferences::speak()`, `EffectiveLanguage`, `ChooseLanguageHandler`, `chooseLanguageChannel`, `ApplicationMenu`
- **A2** **Appearance** is **Match macOS** (the default), **Light** or **Dark**. The choice drives macOS's own theme source, so the window, the native menus, the dialogs and the scrollbars follow it, and the window background has no flash at launch (`#f4f4f1` light, `#000000` dark). — `Appearance`, `Preferences::wear()`, `ChooseAppearanceHandler`, `chooseAppearanceChannel`, `ElectronAppearance`, CHECK `preferences.appearance`
- **A3** The **time zone** is always the computer's, as of app start. There is no setting: a change of the system time zone applies after a restart. — `SystemClock`
- **A4** **Onboarding** (library folders, language) is shown until it is completed once; completing it again changes nothing. Until then every page except Credits opens the **Welcome** page instead, and after it the Welcome page opens What's next. — `Preferences::completeOnboarding()`, `CompleteOnboardingHandler`, `completeOnboardingChannel`, the router guard in `router.ts`

## The Welcome page

- It has no sidebar and no player: the wordmark, one sentence on what the app does, then **Where are your files?**
- The folders suggested by L5 (`~/Music/Injust` named Music, `~/Nextcloud/Injust` named Nextcloud) are listed when they exist, each checked. **Add another folder…** chooses any other folder in the system dialog and lists it, named after itself (after its parent when that name is taken, then numbered). When nothing is suggested, the page says so and offers **Choose a folder…**.
- **Language** offers Follow macOS (with the language it gives), English or Français.
- **Start** adds each checked folder as a library root (L1; a refused folder shows why under its row and the page stays), completes onboarding, applies the chosen language (which reloads the window, A1) and opens What's next. Folders already added by an earlier, interrupted Start are shown as already in the library.
- The page promises, and the app keeps, that nothing in these folders is ever moved, renamed or changed (F1).
— `WelcomePage`, `library/roots.ts` (`rootNameFor`)
