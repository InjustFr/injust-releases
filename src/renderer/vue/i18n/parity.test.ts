import { describe, expect, it } from 'vitest';
import { MESSAGES } from './index';
import type { MessageTree } from './messages';

const flatten = (tree: MessageTree, prefix = ''): Record<string, string> =>
    Object.fromEntries(
        Object.entries(tree).flatMap(([key, value]) =>
            typeof value === 'string' ? [[`${prefix}${key}`, value]] : Object.entries(flatten(value, `${prefix}${key}.`)),
        ),
    );

const en = flatten(MESSAGES['en'] ?? {});
const fr = flatten(MESSAGES['fr'] ?? {});

const placeholders = (message: string): string[] => [...new Set([...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? ''))].sort();
const forms = (message: string): number => message.split('|').length;

const domainSources = import.meta.glob<string>(
    [
        '../../../main/*/Domain/**/Exception/*.ts',
        '../../../main/Stats/Domain/StatFormat.ts',
        '../../../main/Stats/Domain/StatsFailure.ts',
        '!../../../main/Shared/Domain/Exception/DomainException.ts',
    ],
    { query: '?raw', import: 'default', eager: true },
);

const KEY_FAMILIES: Record<string, { prefix: string; values: string }> = {
    '`stats.platform_${failure}`': { prefix: 'stats.platform_', values: 'StatsFailure' },
    '`shared.not_found.${subject}`': { prefix: 'shared.not_found.', values: 'NotFoundSubject' },
    '`stats.unreadable.${reason}`': { prefix: 'stats.unreadable.', values: 'UnreadableReason' },
    '`stats.not_imported.${reason}`': { prefix: 'stats.not_imported.', values: 'RefusedStatFile' },
};

const valuesOf = (sources: string[], name: string): string[] => {
    const declaration = new RegExp(`export const ${name} = \\{([^}]*)\\} as const`);
    const body = sources.map((source) => declaration.exec(source)?.[1]).find((found) => found !== undefined) ?? '';
    return [...body.matchAll(/: '([^']+)'/g)].map((match) => match[1] ?? '');
};

describe('i18n', () => {
    it('loads every namespace in both languages', () => {
        expect(Object.keys(MESSAGES['fr'] ?? {}).sort()).toEqual(Object.keys(MESSAGES['en'] ?? {}).sort());
        expect(Object.keys(en).length).toBeGreaterThan(100);
    });

    it('loads the catalogues shared with main from src/contract/catalogues', () => {
        for (const language of ['en', 'fr']) {
            const namespaces = MESSAGES[language] ?? {};
            expect(Object.keys(namespaces['postKinds'] ?? {}), language).toHaveLength(23);
            expect(namespaces['steps'], language).toBeDefined();
            expect(namespaces['stages'], language).toBeDefined();
        }
    });

    it('has the same keys in English and French', () => {
        expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    });

    it('uses the same placeholders and plural forms in both languages', () => {
        for (const [key, message] of Object.entries(en)) {
            expect(placeholders(fr[key] ?? ''), key).toEqual(placeholders(message));
            expect(forms(fr[key] ?? ''), key).toBe(forms(message));
        }
    });

    it('has no empty message', () => {
        for (const [key, message] of [...Object.entries(en), ...Object.entries(fr)]) {
            expect(message.trim(), key).not.toBe('');
        }
    });

    it('uses a no-break space before French double punctuation', () => {
        for (const [key, message] of Object.entries(fr)) {
            expect(message, key).not.toMatch(/ [:;?!»]|« /);
        }
    });

    it('translates every error key the domain throws', () => {
        const sources = Object.values(domainSources);
        const thrown = sources.flatMap((source) => [...source.matchAll(/super\(\s*([^,)]+)/g)].map((match) => match[1] ?? ''));
        const literals = thrown.filter((argument) => argument.startsWith("'")).map((argument) => argument.slice(1, -1));
        expect(literals.length).toBeGreaterThan(0);
        expect(thrown.filter((argument) => !argument.startsWith("'") && !(argument in KEY_FAMILIES))).toEqual([]);
        const built = Object.values(KEY_FAMILIES).flatMap(({ prefix, values }) => {
            const found = valuesOf(sources, values);
            expect(found, values).not.toEqual([]);
            return found.map((value) => `${prefix}${value}`);
        });
        for (const key of [...literals, ...built]) {
            expect(en[`errors.${key}`], key).toBeDefined();
        }
    });
});
