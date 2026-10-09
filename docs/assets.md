# Assets and licences

Every visual and sound asset shipped with Injust Releases, with its source and licence. No AI-generated images. The app ships no sound of its own: the player only plays Louis's linked files.

## Drawings (project code)

| Asset | Source |
|---|---|
| App icon | Hand-drawn SVG `build/icon.svg` (sleeve-black squircle, proof-white sleeve with crop marks, a lowercase "i" with a round dot), rendered to `build/icon.icns` by `npm run icons` |
| Crop marks | Hand-drawn SVG in `src/renderer/vue/components/ui/CropMarks.vue` |
| Empty-state drawing | Hand-drawn SVG in `src/renderer/vue/components/ui/EmptyProof.vue` (a dashed proof square with four crop marks) |
| Keeper ellipse (final master) | Hand-drawn SVG in `src/renderer/vue/components/ui/KeeperEllipse.vue` |
| Status checks | Hand-drawn SVG in `src/renderer/vue/components/ui/StatusCheck.vue` |
| Phonogram mark (℗ line) | Hand-drawn SVG in `src/renderer/vue/components/release/PhonogramMark.vue` |
| UPC barcode | Drawn from the release's own UPC by `src/renderer/vue/releases/barcode.ts` and `UpcBox.vue` |
| Appearance cards | Hand-drawn SVG mini flats in `src/renderer/vue/components/settings/MiniFlat.vue` |
| Super Productivity plugin icon | Hand-drawn SVG `integrations/super-productivity/icon.svg` (four crop marks around a proof square with a tick), shipped only inside the plugin zip |

## Fonts and icons

| Asset | Source | Licence |
|---|---|---|
| Jost (names, titles, numbers, UI) | The Jost Project Authors (Owen Earl), via `@fontsource-variable/jost` 5.3.0 | SIL OFL 1.1 |
| Literata (sentences) | The Literata Project Authors (TypeTogether), via `@fontsource-variable/literata` 5.3.0 | SIL OFL 1.1 |
| Icons | Lucide contributors, `@lucide/vue` 1.53.0 | ISC |

## Libraries bundled in the app

The renderer bundle and the main process ship these packages (checked with a Vite build that lists every bundled module).

| Library | Packages | Licence |
|---|---|---|
| Vue | `vue`, `@vue/*` 3.5.43 | MIT |
| Vue Router | `vue-router` 5.4.0 | MIT |
| Vue I18n | `vue-i18n`, `@intlify/*` 11.4.13 | MIT |
| Reka UI | `reka-ui` 2.11.0 | MIT |
| Floating UI (inside Reka UI) | `@floating-ui/*` | MIT |
| VueUse (inside Reka UI) | `@vueuse/core`, `@vueuse/shared` 14.4.0 | MIT |
| Internationalized (inside Reka UI; the date picker) | `@internationalized/date` 3.12.4, `@internationalized/number` | Apache 2.0 |
| aria-hidden, defu, ohash (inside Reka UI) | `aria-hidden`, `defu`, `ohash` | MIT |
| vue-draggable-plus | `vue-draggable-plus` 0.6.1 | MIT |
| SortableJS (inside vue-draggable-plus) | Sortable 1.15.2 | MIT |
| Valibot (main process) | `valibot` 1.5.0 | MIT |
| ulid (main process) | `ulid` 3.0.2 | MIT |
| Electron | `electron` 44.7.0; its licence is bundled as `Resources/licenses/LICENSE.electron.txt` from `node_modules/electron/dist/LICENSE` | MIT |
| Chromium (inside Electron) | `node_modules/electron/dist/LICENSES.chromium.html`, bundled as `Resources/licenses/LICENSES.chromium.html` | Various, listed in the file |
| Node.js (inside Electron) | — | MIT |
| SQLite (inside Node.js, `node:sqlite`) | — | Public domain |

The Credits page lists the same entries from `src/renderer/vue/credits/credits.ts`; its test fails when the renderer imports a package, or `package.json` lists a runtime dependency, that no credit covers.

Add any new third-party asset here **and** on the `/credits` page (`src/renderer/vue/credits/credits.ts`, with its author in `credits.json`).
