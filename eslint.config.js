import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import vue from 'eslint-plugin-vue';
import vueParser from 'vue-eslint-parser';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import noComments from './eslint/no-comments.js';

const READ_SYNC_API = ['stat', 'lstat', 'readdir', 'readFile', 'access', 'constants', 'createReadStream', 'opendir'];
const READ_PROMISE_API = [...READ_SYNC_API, 'realpath'];
const NO_CHILD_PROCESS = ['node:child_process', 'child_process'].map((name) => ({ name, message: 'No child processes.' }));
const READ_ONLY_FS = [
    ...['node:fs', 'fs', 'original-fs'].map((name) => ({ name, allowImportNames: READ_SYNC_API })),
    ...['node:fs/promises', 'fs/promises'].map((name) => ({ name, allowImportNames: READ_PROMISE_API })),
];
const NO_WRITE_MODULES = ['node:sqlite', 'sqlite', 'node:module', 'module', 'node:worker_threads', 'worker_threads'].map((name) => ({
    name,
    message: 'Write-capable module: only Infrastructure/{Persistence,Backup,System} may use it.',
}));
const ENUM_SELECTOR = { selector: 'TSEnumDeclaration', message: 'Use an as-const object.' };
const NO_DYNAMIC_WRITE_API = [
    ENUM_SELECTOR,
    {
        selector: 'ImportExpression[source.value=/^(node:)?(fs|fs\\/promises|original-fs|sqlite|module|child_process|worker_threads)$/]',
        message: 'No dynamic import of a write-capable module outside Infrastructure/{Persistence,Backup,System}.',
    },
    {
        selector: 'MemberExpression[property.name=/^(getBuiltinModule|dlopen)$/]',
        message: 'No getBuiltinModule or dlopen: they bypass the read-only import rules.',
    },
    {
        selector: "MemberExpression[object.name='process'][property.name='binding']",
        message: 'No process.binding: it bypasses the read-only import rules.',
    },
];
const WRITE_ALLOWED = ['src/main/Infrastructure/Persistence/**', 'src/main/Infrastructure/Backup/**', 'src/main/Infrastructure/System/**'];
const ELECTRON_SHELL = 'src/main/Presentation/Native/ElectronShell.ts';
const USE_API_UNTIL_41 = [
    'src/renderer/vue/presentation/components/release/AttachSingleDialog.vue',
    'src/renderer/vue/presentation/components/release/FindFilesMenu.vue',
    'src/renderer/vue/presentation/components/release/PromoteSingleDialog.vue',
    'src/renderer/vue/presentation/components/release/ReleaseFacts.vue',
    'src/renderer/vue/presentation/components/release/ReleaseFiles.vue',
    'src/renderer/vue/presentation/components/release/ReleaseNotes.vue',
    'src/renderer/vue/presentation/components/release/SleeveBack.vue',
    'src/renderer/vue/presentation/components/release/WarningList.vue',
    'src/renderer/vue/presentation/components/releases/ChangeTypeDialog.vue',
    'src/renderer/vue/presentation/components/releases/EditReleaseDialog.vue',
    'src/renderer/vue/presentation/components/releases/NewReleaseDialog.vue',
    'src/renderer/vue/presentation/components/releases/RescheduleDialog.vue',
    'src/renderer/vue/presentation/components/plan/AddStepDialog.vue',
    'src/renderer/vue/presentation/components/plan/EditStepDialog.vue',
    'src/renderer/vue/presentation/components/plan/MoveStepDialog.vue',
    'src/renderer/vue/presentation/components/plan/TemplateUpdateDialog.vue',
    'src/renderer/vue/presentation/components/celebration/CelebrationLayer.vue',
    'src/renderer/vue/presentation/pages/ReleasePage.vue',
    'src/renderer/vue/presentation/pages/ReleasesPage.vue',
    'src/renderer/vue/presentation/pages/NextPage.vue',
];
const USE_API_UNTIL_42 = [
    'src/renderer/vue/presentation/components/song/SongFacts.vue',
    'src/renderer/vue/presentation/components/song/SongNotes.vue',
    'src/renderer/vue/presentation/components/songs/AddSongDialog.vue',
    'src/renderer/vue/presentation/components/songs/AddToReleaseDialog.vue',
    'src/renderer/vue/presentation/components/songs/SongEditor.vue',
    'src/renderer/vue/presentation/components/songCredits/ContributorDialog.vue',
    'src/renderer/vue/presentation/components/songCredits/CreditsDialog.vue',
    'src/renderer/vue/presentation/components/songCredits/CreditSelfDialog.vue',
    'src/renderer/vue/presentation/components/sheet/GenresDialog.vue',
    'src/renderer/vue/presentation/components/sheet/ReleaseInfoDialog.vue',
    'src/renderer/vue/presentation/components/sheet/ReleaseSheet.vue',
    'src/renderer/vue/presentation/components/sheet/SongLyrics.vue',
    'src/renderer/vue/presentation/pages/SongPage.vue',
    'src/renderer/vue/presentation/pages/SongsPage.vue',
    'src/renderer/vue/presentation/pages/CreditsPage.vue',
];
const USE_API_UNTIL_43 = [
    'src/renderer/vue/presentation/components/publishing/AddPostDialog.vue',
    'src/renderer/vue/presentation/components/publishing/EditPostDialog.vue',
    'src/renderer/vue/presentation/components/publishing/MarkShootDialog.vue',
    'src/renderer/vue/presentation/components/publishing/PromoteDialog.vue',
    'src/renderer/vue/presentation/components/publishing/ReplaceSeriesDialog.vue',
    'src/renderer/vue/presentation/components/publishing/ShootList.vue',
    'src/renderer/vue/presentation/components/publishing/SwapPostDialog.vue',
    'src/renderer/vue/presentation/components/series/PostSeriesField.vue',
    'src/renderer/vue/presentation/components/series/SeriesEpisodes.vue',
    'src/renderer/vue/presentation/components/series/SeriesTab.vue',
    'src/renderer/vue/presentation/components/footage/ClipImportDialog.vue',
    'src/renderer/vue/presentation/components/footage/ClipTargetDialog.vue',
    'src/renderer/vue/presentation/components/footage/PickClipDialog.vue',
    'src/renderer/vue/presentation/components/footage/PickPostDialog.vue',
    'src/renderer/vue/presentation/components/footage/TagClipDialog.vue',
    'src/renderer/vue/presentation/components/stats/PromotionReviewDialog.vue',
    'src/renderer/vue/presentation/components/stats/StatsImportDialog.vue',
    'src/renderer/vue/presentation/components/stats/StatsTab.vue',
    'src/renderer/vue/presentation/pages/PublishingPage.vue',
];
const USE_API_UNTIL_44 = [
    'src/renderer/vue/presentation/components/files/EditLinkDialog.vue',
    'src/renderer/vue/presentation/components/files/LocateDialog.vue',
    'src/renderer/vue/presentation/components/library/ImportWizard.vue',
    'src/renderer/vue/presentation/components/library/LibraryBanner.vue',
    'src/renderer/vue/presentation/components/library/LinkSuggestionsDialog.vue',
    'src/renderer/vue/presentation/components/settings/SettingsArtist.vue',
    'src/renderer/vue/presentation/components/settings/SettingsPublishing.vue',
    'src/renderer/vue/presentation/components/settings/SettingsTaskSharing.vue',
    'src/renderer/vue/presentation/components/player/AppTransport.vue',
    'src/renderer/vue/presentation/layouts/AppShell.vue',
    'src/renderer/vue/presentation/pages/LibraryPage.vue',
    'src/renderer/vue/presentation/pages/SettingsPage.vue',
    'src/renderer/vue/presentation/pages/WelcomePage.vue',
];
const INK_IN = 'src/renderer/vue/presentation/composables/useInkIn.ts';
const CONTEXT_MENU = 'src/renderer/vue/application/useContextMenu.ts';
const RENDERER_BAN = ['electron', 'node:*', 'fs', 'fs/*', 'original-fs', 'child_process', '**/main/**', '**/preload/**'];
const importGuard = (...regexes) => ['error', { patterns: [{ group: RENDERER_BAN }, ...regexes.map((regex) => ({ regex }))] }];
const NO_INFRASTRUCTURE = '/infrastructure(/|$)';
const NO_PRESENTATION = '/presentation(/|$)';
const NO_USE_API = '/application/useApi(\\.ts)?$';
const layer = (name, ...regexes) => ({
    files: [`src/renderer/vue/${name}/**/*.{ts,vue}`],
    ignores: ['**/*.test.ts'],
    rules: { 'no-restricted-imports': importGuard(...regexes) },
});
const exception = (files, ...regexes) => ({ files, rules: { 'no-restricted-imports': importGuard(...regexes) } });

export default defineConfig(
    { ignores: ['out/**', 'dist/**', 'build/**', 'tests/e2e/report/**', 'test-results/**', '.claude/**', '.verify/**'] },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    vue.configs['flat/recommended'],
    {
        languageOptions: {
            parserOptions: {
                projectService: { allowDefaultProject: ['eslint.config.js', '.dependency-cruiser.cjs', 'eslint/*.js', 'scripts/*.mjs'] },
                tsconfigRootDir: import.meta.dirname,
                extraFileExtensions: ['.vue'],
            },
        },
        plugins: { local: { rules: { 'no-comments': noComments } } },
        rules: {
            'local/no-comments': 'error',
            'no-restricted-syntax': ['error', ENUM_SELECTOR],
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
        },
    },
    { files: ['**/*.vue'], languageOptions: { parser: vueParser, parserOptions: { parser: tseslint.parser } } },
    {
        files: ['src/renderer/**/*.{ts,vue}'],
        languageOptions: { globals: globals.browser },
        rules: {
            'vue/no-bare-strings-in-template': [
                'error',
                { allowlist: ['injust', '·', '—', '–', '/', '×', '+', '−', '%', ':', '(', ')', '›'] },
            ],
            'vue/block-lang': ['error', { script: { lang: 'ts' } }],
            'vue/component-api-style': ['error', ['script-setup']],
            'vue/define-macros-order': 'error',
            'vue/no-v-html': 'error',
            'no-restricted-imports': importGuard(),
        },
    },
    layer('domain', '^[^.]', '/(application|infrastructure|presentation|i18n)(/|$)'),
    layer('infrastructure', '/(application|presentation|i18n)(/|$)'),
    layer('application', NO_PRESENTATION),
    layer('i18n', '/(application|infrastructure|presentation)(/|$)'),
    layer('presentation', NO_INFRASTRUCTURE, NO_USE_API),
    exception([...USE_API_UNTIL_41, ...USE_API_UNTIL_42, ...USE_API_UNTIL_43, ...USE_API_UNTIL_44], NO_INFRASTRUCTURE),
    exception([INK_IN], '/infrastructure(?!/songs/inkSeen$)(/|$)', NO_USE_API),
    exception([CONTEXT_MENU], '/presentation(?!/composables/useReturnFocus$)(/|$)'),
    {
        files: ['src/main/**/*.ts'],
        ignores: WRITE_ALLOWED,
        languageOptions: { globals: globals.node },
        rules: {
            'no-restricted-imports': ['error', { paths: [...READ_ONLY_FS, ...NO_CHILD_PROCESS, ...NO_WRITE_MODULES] }],
            'no-restricted-syntax': ['error', ...NO_DYNAMIC_WRITE_API],
            'no-restricted-globals': [
                'error',
                { name: 'require', message: 'No require: import read-only APIs statically.' },
                { name: 'module', message: 'No module.require: import read-only APIs statically.' },
            ],
        },
    },
    {
        files: WRITE_ALLOWED,
        languageOptions: { globals: globals.node },
        rules: { 'no-restricted-imports': ['error', { paths: NO_CHILD_PROCESS }] },
    },
    {
        files: ['src/main/**/*.ts'],
        ignores: [ELECTRON_SHELL],
        rules: {
            'no-restricted-properties': [
                'error',
                { object: 'shell', property: 'trashItem' },
                { object: 'shell', property: 'openExternal', message: 'Use the Shell port (Presentation/Native).' },
                { object: 'shell', property: 'openPath', message: 'Use the Shell port (Presentation/Native).' },
            ],
        },
    },
    {
        files: [ELECTRON_SHELL],
        rules: { 'no-restricted-properties': ['error', { object: 'shell', property: 'trashItem' }] },
    },
    {
        files: ['src/main/Infrastructure/Persistence/**/*.ts'],
        rules: { '@typescript-eslint/no-unnecessary-type-parameters': 'off' },
    },
    {
        files: ['src/preload/**/*.ts', 'src/contract/**/*.ts', 'tests/**/*.ts'],
        rules: { 'no-restricted-imports': ['error', { paths: NO_CHILD_PROCESS }] },
    },
    {
        files: ['integrations/**/*.ts'],
        ignores: ['integrations/**/vite.config.ts'],
        languageOptions: { globals: globals.browser },
        rules: {
            'no-restricted-globals': [
                'error',
                ...['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({
                    name,
                    message: 'The plugin never uses the network.',
                })),
            ],
            'no-restricted-imports': [
                'error',
                { patterns: ['node:*', 'electron', 'fs', 'fs/*', 'child_process', 'http', 'https', 'net', 'dgram', 'tls'] },
            ],
        },
    },
    {
        files: ['tests/e2e/**/*.ts'],
        rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
    },
    {
        files: ['**/*.{js,cjs,mjs}'],
        extends: [tseslint.configs.disableTypeChecked],
        languageOptions: { globals: globals.node },
    },
    prettier,
);
