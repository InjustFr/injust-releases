import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url).pathname;
const eslint = new ESLint({ cwd: ROOT });
const VUE = 'src/renderer/vue';

async function refused(filePath: string, specifiers: string[]): Promise<string[]> {
    const code = specifiers
        .map((specifier, index) => {
            const name = `probe${String(index)}`;
            const forms = [`import * as ${name} from '${specifier}';`, `import type * as ${name} from '${specifier}';`];
            return index % 3 === 2 ? `export * from '${specifier}';` : (forms[index % 3] ?? '');
        })
        .join('\n');
    const script = filePath.endsWith('.vue') ? `<script setup lang="ts">\n${code}\n</script>\n` : `${code}\n`;
    const [result] = await eslint.lintText(script, { filePath: `${ROOT}${filePath}` });
    const lines = new Set(
        (result?.messages ?? []).filter((message) => message.ruleId === 'no-restricted-imports').map((message) => message.line),
    );
    const offset = filePath.endsWith('.vue') ? 2 : 1;
    return specifiers.filter((_, index) => lines.has(index + offset));
}

const contract = '../../../../contract/api';

const CASES: { file: string; refused: string[]; allowed: string[] }[] = [
    {
        file: `${VUE}/domain/dates/days.ts`,
        refused: ['vue', '../../application/useApi', '../../infrastructure/api/createApi', '../../presentation/ui/roving', '../../i18n'],
        allowed: ['./rollover', contract],
    },
    {
        file: `${VUE}/infrastructure/api/createApi.ts`,
        refused: ['../../application/useApi', '../../presentation/ui/roving', '../../i18n/index'],
        allowed: ['../../domain/errors/ApiError', contract, 'vue'],
    },
    {
        file: `${VUE}/application/useApi.ts`,
        refused: ['../presentation/composables/useReturnFocus', '../presentation/ui/roving'],
        allowed: ['../infrastructure/api/createApi', '../domain/dates/days', '../i18n/index', 'vue'],
    },
    {
        file: `${VUE}/i18n/locale.ts`,
        refused: ['../application/useApi', '../infrastructure/api/createApi', '../presentation/ui/roving'],
        allowed: ['../domain/dates/days', './stops', 'vue-i18n'],
    },
    {
        file: `${VUE}/presentation/components/ui/CropMarks.vue`,
        refused: ['../../../infrastructure/api/createApi', '../../../application/useApi'],
        allowed: ['../../../application/useToast', '../../../domain/dates/days', '../../../i18n/index'],
    },
    {
        file: `${VUE}/presentation/pages/NextPage.vue`,
        refused: ['../../infrastructure/songs/inkSeen', '../../application/useApi'],
        allowed: ['../../application/useNextPage'],
    },
    {
        file: `${VUE}/presentation/pages/PublishingPage.vue`,
        refused: ['../../application/useApi'],
        allowed: ['../../application/usePublishingPage'],
    },
    {
        file: `${VUE}/presentation/pages/SongPage.vue`,
        refused: ['../../application/useApi', '../../infrastructure/api/createApi'],
        allowed: ['../../application/useSongPage'],
    },
    {
        file: `${VUE}/presentation/composables/useInkIn.ts`,
        refused: ['../../infrastructure/api/createApi', '../../application/useApi', '../../infrastructure/songs/inkSeen'],
        allowed: ['../../application/useInkSeen'],
    },
    {
        file: `${VUE}/application/useContextMenu.ts`,
        refused: ['../presentation/ui/roving', '../presentation/composables/useRail', '../presentation/composables/useReturnFocus'],
        allowed: ['./useReturnFocus', '../domain/ui/menu'],
    },
    {
        file: `${VUE}/presentation/components/library/ImportWizard.vue`,
        refused: ['../../../application/useApi', '../../../infrastructure/bridge', '../../../infrastructure/player/audioDevice'],
        allowed: ['../../../application/useImportSteps'],
    },
];

const OUTSIDE = ['electron', 'node:fs', 'fs', '../../../main/index', '../../../preload/index'];

describe('renderer layers', () => {
    it.each(CASES)(
        'guards the imports of $file',
        async ({ file, refused: wrong, allowed }) => {
            expect(await refused(file, [...wrong, ...allowed])).toEqual(wrong);
        },
        60_000,
    );

    it.each([...CASES.map(({ file }) => file), `${VUE}/domain/dates/days.test.ts`, `${VUE}/testing/fixtures.ts`, 'src/renderer/main.ts'])(
        'keeps electron, Node, main and preload out of %s',
        async (file) => {
            expect(await refused(file, OUTSIDE)).toEqual(OUTSIDE);
        },
        60_000,
    );
});
