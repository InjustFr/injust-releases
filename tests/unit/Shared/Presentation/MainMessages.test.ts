import { describe, expect, it } from 'vitest';
import en from '../../../../src/main/Shared/Presentation/Window/i18n/en.json';
import fr from '../../../../src/main/Shared/Presentation/Window/i18n/fr.json';

interface Tree {
    [key: string]: string | Tree;
}

const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
    Object.fromEntries(
        Object.entries(tree).flatMap(([key, value]) =>
            typeof value === 'string' ? [[`${prefix}${key}`, value]] : Object.entries(flatten(value, `${prefix}${key}.`)),
        ),
    );

describe('main-process messages', () => {
    it('have the same keys in English and French', () => {
        expect(Object.keys(flatten(fr as Tree)).sort()).toEqual(Object.keys(flatten(en as Tree)).sort());
    });

    it('have no empty message', () => {
        for (const messages of [en, fr]) {
            expect(Object.values(flatten(messages as Tree)).every((message) => message.trim() !== '')).toBe(true);
        }
    });
});
