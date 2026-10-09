import { describe, expect, it } from 'vitest';
import { postView } from '../testing/fixtures';
import { canPick, clipLine } from './postLine';

const song = { id: 'snh', title: 'She Needs Help' };

describe('clip line of a post (J12)', () => {
    it('names the picked clips first', () => {
        const clips = [{ linkId: 'a', name: 'a.mov', missing: false }];
        expect(clipLine(postView({ clips, clipNote: 'pick', stockLeft: 2, song }))).toEqual({ type: 'clips', clips });
    });

    it('says how many are left, or that none is, or asks which went out', () => {
        expect(clipLine(postView({ kind: 'guitar_playthrough', clipNote: 'pick', stockLeft: 2, song }))).toEqual({
            type: 'pick',
            n: 2,
            kind: 'guitar_playthrough',
            song: 'She Needs Help',
        });
        expect(clipLine(postView({ kind: 'performance', clipNote: 'none_left', stockLeft: 0, song }))).toEqual({
            type: 'none_left',
            kind: 'performance',
            song: 'She Needs Help',
        });
        expect(clipLine(postView({ clipNote: 'which', song }))).toEqual({ type: 'which' });
        expect(clipLine(postView())).toBeNull();
        expect(clipLine(postView({ clipNote: 'pick', stockLeft: 1, song: null }))).toBeNull();
    });

    it('offers to pick only when clips are left or one went out', () => {
        expect(canPick({ type: 'which' })).toBe(true);
        expect(canPick({ type: 'pick', n: 1, kind: 'performance', song: 'x' })).toBe(true);
        expect(canPick({ type: 'none_left', kind: 'performance', song: 'x' })).toBe(false);
        expect(canPick(null)).toBe(false);
    });
});
