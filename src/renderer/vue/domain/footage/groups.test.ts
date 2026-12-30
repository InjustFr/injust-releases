import { describe, expect, it } from 'vitest';
import { clipView, fileLink } from '../../testing/fixtures';
import { createI18nFor } from '../../i18n/index';
import { CLIP_FILTERS, clipFilter, clipGroups, lowerFirst, shows, unsortedCount } from './groups';

const clip = (id: string, over: Parameters<typeof clipView>[0] = {}) => clipView({ link: fileLink({ id, name: `${id}.mov` }), ...over });

describe('footage groups', () => {
    const snh = clip('a');
    const nge = clip('b', { song: { id: 'nge', title: 'Never Good Enough' }, kind: 'vocal_take', state: 'used' });
    const broll = clip('c', { song: null, kind: 'mood_broll' });
    const raw = clip('d', { song: null, kind: null, state: 'unsorted' });
    const tagless = clip('e', { kind: null, state: 'unsorted' });
    const all = [snh, nge, broll, raw, tagless];

    it('groups by song in the view’s order, then any song, then not sorted (J3)', () => {
        const groups = clipGroups(all, 'all');
        expect(groups.map((group) => group.key)).toEqual(['song-snh', 'song-nge', 'any', 'unsorted']);
        expect(groups[3]?.clips.map((entry) => entry.link.id)).toEqual(['d', 'e']);
    });

    it('filters on the state and drops the empty groups', () => {
        expect(clipGroups(all, 'used').map((group) => group.key)).toEqual(['song-nge']);
        expect(clipGroups(all, 'unsorted').map((group) => group.key)).toEqual(['unsorted']);
        expect(clipGroups(all, 'picked')).toEqual([]);
        expect(shows(snh, 'ready')).toBe(true);
        expect(shows(snh, 'used')).toBe(false);
    });

    it('reads a filter from the session and counts the clips not sorted', () => {
        expect(clipFilter('picked')).toBe('picked');
        expect(clipFilter('other')).toBe('all');
        expect(unsortedCount(all)).toBe(2);
    });

    it('lowers the first letter of a kind name, never an acronym', () => {
        expect(lowerFirst('Guitar playthrough')).toBe('guitar playthrough');
        expect(lowerFirst('Tone clip (Neural DSP)')).toBe('tone clip (Neural DSP)');
        expect(lowerFirst('DSP clip')).toBe('DSP clip');
        expect(lowerFirst('')).toBe('');
    });
});

describe('footage filter labels', () => {
    it('labels every filter in English and French', () => {
        for (const language of ['en', 'fr'] as const) {
            const i18n = createI18nFor(language).global;
            for (const filter of CLIP_FILTERS) {
                expect(i18n.te(`footage.filter.${filter}`), `${language} ${filter}`).toBe(true);
            }
        }
    });
});
