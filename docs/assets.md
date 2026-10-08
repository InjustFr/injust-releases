# Assets and licences

Every visual and sound asset shipped with Injust Releases, with its source and licence. No AI-generated images.

| Asset | Source | Licence |
|---|---|---|
| App icon | Hand-drawn SVG `build/icon.svg` (sleeve-black squircle, proof-white sleeve with crop marks, a lowercase "i" with a round dot), rendered to `build/icon.icns` by `npm run icons` | Project code |
| Appearance cards | Hand-drawn SVG mini flats in `src/renderer/vue/components/settings/MiniFlat.vue` | Project code |
| Jost (names, titles, numbers, UI) | The Jost Project Authors (Owen Earl), via `@fontsource-variable/jost` 5.3.0 | SIL OFL 1.1 |
| Literata (sentences) | The Literata Project Authors (TypeTogether), via `@fontsource-variable/literata` 5.3.0 | SIL OFL 1.1 |
| Icons | Lucide, `@lucide/vue` 1.53.0 | ISC |
| Electron licence | `node_modules/electron/dist/LICENSE`, bundled as `Resources/licenses/LICENSE.electron.txt` | MIT |
| Chromium licences | `node_modules/electron/dist/LICENSES.chromium.html`, bundled as `Resources/licenses/LICENSES.chromium.html` | Various, listed in the file |

Libraries credited on the same page: Reka UI, Vue, Vue Router, Vue I18n, vue-draggable-plus and SortableJS, valibot and ulid (MIT), Node.js (MIT) and SQLite (public domain).

Add any new third-party asset here **and** on the `/credits` page (`src/renderer/vue/pages/CreditsPage.vue`).
