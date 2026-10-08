# Preferences

- **A1** **Language** is English, French or "follow macOS".
  - Following macOS uses the first preferred macOS language that is English or French, otherwise English.
  - Changing the language reloads the window and rebuilds the native menu in the new language.
  — `Preferences::speak()`, `EffectiveLanguage`, `ChooseLanguageHandler`, `chooseLanguageChannel`, `ApplicationMenu`
- **A2** **Appearance** is **Match macOS** (the default), **Light** or **Dark**. The choice drives macOS's own theme source, so the window, the native menus, the dialogs and the scrollbars follow it, and the window background has no flash at launch (`#f4f4f1` light, `#000000` dark). — `Appearance`, `Preferences::wear()`, `ChooseAppearanceHandler`, `chooseAppearanceChannel`, `ElectronAppearance`, CHECK `preferences.appearance`
- **A3** The **time zone** is always the computer's, as of app start. There is no setting: a change of the system time zone applies after a restart. — `SystemClock`
- **A4** **Onboarding** (library folders, language) is shown until it is completed once; completing it again changes nothing. — `Preferences::completeOnboarding()`
