import { describe, expect, it } from 'vitest';
import { clipView, fileLink } from '../testing/fixtures';
import { undoImport, undoMarkUsed, undoPick, undoSetPostClips, undoTag, undoUnpick } from './undo';

const pickedFor = { key: 'r:2027-08-21', day: '2027-08-21', kind: 'guitar_playthrough' as const, song: null, status: 'todo' as const };

describe('footage undo is one command', () => {
    const clip = clipView({ link: fileLink({ id: 'c' }) });

    it('tags back to the previous song and kind', () => {
        expect(undoTag(clip)).toEqual({ channel: 'tag-clip', request: { linkId: 'c', songId: 'snh', kind: 'guitar_playthrough' } });
        expect(undoTag({ ...clip, song: null, kind: null })).toEqual({
            channel: 'tag-clip',
            request: { linkId: 'c', songId: null, kind: null },
        });
    });

    it('picks back to the previous post, or unpicks', () => {
        expect(undoPick(clip)).toEqual({ channel: 'unpick-clip', request: { linkId: 'c' } });
        expect(undoPick({ ...clip, pickedFor })).toEqual({ channel: 'pick-clip', request: { linkId: 'c', postKey: 'r:2027-08-21' } });
        expect(undoUnpick({ ...clip, pickedFor })).toEqual({ channel: 'pick-clip', request: { linkId: 'c', postKey: 'r:2027-08-21' } });
        expect(undoUnpick(clip)).toBeNull();
    });

    it('sets a post’s previous clips back', () => {
        expect(undoSetPostClips('k', ['a', 'b'])).toEqual({ channel: 'set-post-clips', request: { postKey: 'k', linkIds: ['a', 'b'] } });
    });

    it('marks back the previous hand-set day, or none', () => {
        expect(undoMarkUsed(clip)).toEqual({ channel: 'mark-clip-used', request: { linkId: 'c', on: null } });
        expect(undoMarkUsed({ ...clip, usedOn: '2027-08-01', usedByHand: true })).toEqual({
            channel: 'mark-clip-used',
            request: { linkId: 'c', on: '2027-08-01' },
        });
        expect(undoMarkUsed({ ...clip, usedOn: '2027-08-21', usedByHand: false })).toEqual({
            channel: 'mark-clip-used',
            request: { linkId: 'c', on: null },
        });
    });

    it('undoes an import by its new links', () => {
        expect(undoImport({ linkIds: ['a', 'f'] })).toEqual({ channel: 'undo-clip-import', request: { linkIds: ['a', 'f'] } });
        expect(undoImport({ linkIds: [] })).toBeNull();
    });
});
