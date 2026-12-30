import { describe, expect, it } from 'vitest';
import { clipView } from '../../testing/fixtures';
import { clipTags, common, KEEP } from './bulk';

describe('tagging several clips (J3)', () => {
    it('shows the value the clips share, or keeps each one when they differ', () => {
        expect(common(['snh', 'snh'])).toBe('snh');
        expect(common([null, null])).toBeNull();
        expect(common(['snh', null])).toBe(KEEP);
        expect(common([])).toBe(KEEP);
    });

    it('sets the chosen song and kind on every clip, and keeps each clip’s own where asked', () => {
        const a = clipView({ link: { ...clipView().link, id: 'a' }, song: { id: 'snh', title: 'She Needs Help' }, kind: 'performance' });
        const b = clipView({ link: { ...clipView().link, id: 'b' }, song: null, kind: null });
        expect(clipTags([a, b], 'nge', KEEP)).toEqual([
            { linkId: 'a', songId: 'nge', kind: 'performance' },
            { linkId: 'b', songId: 'nge', kind: null },
        ]);
        expect(clipTags([a, b], KEEP, null)).toEqual([
            { linkId: 'a', songId: 'snh', kind: null },
            { linkId: 'b', songId: null, kind: null },
        ]);
    });
});
