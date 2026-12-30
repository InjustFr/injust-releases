import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../../i18n/index';
import { CREDITS, creditFor, packageOf } from './credits';

const sources = import.meta.glob<string>(['../../../**/*.{vue,ts,css}', '!../../../**/*.test.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
});
const manifest = import.meta.glob<string>('../../../../../package.json', { query: '?raw', import: 'default', eager: true });

const SPECIFIER = /(?:from\s+|import\s+|@import\s+)['"]([^'"]+)['"]/g;
const TYPE_ONLY = /^import\s+type\s/;

function runtimePackages(): Set<string> {
    const found = new Set<string>();
    for (const source of Object.values(sources)) {
        for (const line of source.split('\n')) {
            if (TYPE_ONLY.test(line.trim())) {
                continue;
            }
            for (const match of line.matchAll(SPECIFIER)) {
                const name = packageOf(match[1] ?? '');
                if (name !== null) {
                    found.add(name);
                }
            }
        }
    }
    const pkg = JSON.parse(Object.values(manifest)[0] ?? '{}') as { dependencies?: Record<string, string> };
    for (const name of Object.keys(pkg.dependencies ?? {})) {
        found.add(name);
    }
    return found;
}

const lookup = (language: string, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], MESSAGES[language]);

describe('credits', () => {
    it('credits every package the app ships, renderer imports and main dependencies alike', () => {
        const packages = runtimePackages();
        expect(packages.size).toBeGreaterThan(8);
        const missing = [...packages].filter((name) => creditFor(name) === null);
        expect(missing).toEqual([]);
    });

    it('credits the packages bundled inside the libraries too', () => {
        for (const name of [
            '@floating-ui/dom',
            '@vueuse/core',
            '@intlify/core-base',
            '@internationalized/number',
            'aria-hidden',
            'defu',
            'ohash',
            'sortablejs',
            '@vue/runtime-dom',
        ]) {
            expect(creditFor(name), name).not.toBeNull();
        }
    });

    it('names the author and the licence of every credit in English and French', () => {
        for (const language of ['en', 'fr']) {
            for (const entry of CREDITS) {
                expect(typeof lookup(language, `credits.author.${entry.id}`), `${language} ${entry.id}`).toBe('string');
                expect(typeof lookup(language, `credits.licenceName.${entry.licence}`), `${language} ${entry.licence}`).toBe('string');
            }
        }
    });

    it('opens licences over https only', () => {
        for (const entry of CREDITS) {
            expect(entry.url).toMatch(/^https:\/\//);
        }
    });

    it('reads package names from import specifiers', () => {
        expect(packageOf('@lucide/vue')).toBe('@lucide/vue');
        expect(packageOf('@fontsource-variable/jost/wght.css')).toBe('@fontsource-variable/jost');
        expect(packageOf('vue-router')).toBe('vue-router');
        expect(packageOf('./tokens.css')).toBeNull();
        expect(packageOf('node:fs')).toBeNull();
    });
});
