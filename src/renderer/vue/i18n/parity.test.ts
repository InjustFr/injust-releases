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

const exceptionSources = import.meta.glob<string>('../../../main/*/Domain/**/Exception/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
});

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
        const sources = Object.values(exceptionSources);
        expect(sources.length).toBeGreaterThan(0);
        const keys = sources.flatMap((source) => [...source.matchAll(/super\('([a-z_.]+)'/g)].map((match) => match[1] ?? ''));
        const subjects = sources.flatMap((source) =>
            source.includes('shared.not_found.') ? [...source.matchAll(/: '([a-z]+)',/g)].map((match) => match[1] ?? '') : [],
        );
        expect(subjects.length).toBeGreaterThan(0);
        for (const key of [...keys, ...subjects.map((subject) => `shared.not_found.${subject}`)]) {
            expect(en[`errors.${key}`], key).toBeDefined();
        }
    });
});
