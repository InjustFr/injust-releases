import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../../i18n/index';
import { groupTitle, isShortcutsKey, SHORTCUT_GROUPS, SHORTCUTS } from './shortcuts';

const lookup = (language: string, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], MESSAGES[language]);

describe('keyboard shortcuts sheet', () => {
    it('lists the groups of the design, each with a translated title', () => {
        expect(SHORTCUT_GROUPS).toEqual([
            'everywhere',
            'player',
            'rows',
            'tracklist',
            'lists',
            'footage',
            'stats',
            'series',
            'sheet',
            'review',
        ]);
        for (const language of ['en', 'fr']) {
            for (const group of SHORTCUT_GROUPS) {
                expect(typeof lookup(language, groupTitle(group)), `${language} ${group}`).toBe('string');
            }
        }
    });

    it('labels every shortcut in English and French', () => {
        for (const language of ['en', 'fr']) {
            for (const shortcut of Object.values(SHORTCUTS).flat()) {
                expect(typeof lookup(language, shortcut.label), `${language} ${shortcut.label}`).toBe('string');
                expect(shortcut.keys.length).toBeGreaterThan(0);
            }
        }
    });

    it('covers the menu shortcuts of the design', () => {
        const combos = SHORTCUTS.everywhere.flatMap((shortcut) => shortcut.keys.map((keys) => keys.join('')));
        for (const combo of ['⌘1', '⌘2', '⌘3', '⌘4', '⌘5', '⌘,', '⌘N', '⇧⌘N', '⇧⌘I', '⌘L', '⇧⌘B', '⌘F', '⌘/', '⌃⌘S']) {
            expect(combos).toContain(combo);
        }
    });

    it('lists the release sheet’s keys in their own group: ⌘⌥4, c and Enter', () => {
        const combos = SHORTCUTS.everywhere.flatMap((shortcut) => shortcut.keys.map((keys) => keys.join('')));
        expect(combos).toContain('⌘⌥4');
        expect(SHORTCUTS.sheet.map((shortcut) => shortcut.keys.map((keys) => keys.join('')).join(' '))).toEqual(['c', '↩']);
    });

    it('lists the footage keys in their own group and the four Publishing tabs', () => {
        expect(SHORTCUTS.footage.map((shortcut) => shortcut.keys.map((keys) => keys.join('')).join(' '))).toEqual(['↩', 'Space', 't', 'p']);
        expect(SHORTCUTS.stats[0]?.keys.map((keys) => keys.join(''))).toEqual(['⌘⌥1', '⌘⌥2', '⌘⌥3', '⌘⌥4']);
        expect(SHORTCUTS.series.map((shortcut) => shortcut.keys.map((keys) => keys.join('')).join(' '))).toEqual(['n']);
    });

    it('opens on ? without a modifier', () => {
        expect(isShortcutsKey({ key: '?', metaKey: false, ctrlKey: false, altKey: false })).toBe(true);
        expect(isShortcutsKey({ key: '?', metaKey: true, ctrlKey: false, altKey: false })).toBe(false);
        expect(isShortcutsKey({ key: '/', metaKey: false, ctrlKey: false, altKey: false })).toBe(false);
    });
});
