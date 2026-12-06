import { describe, expect, it } from 'vitest';
import { postView } from '../testing/fixtures';
import { addedKey, undoAdd, undoDelete, undoPostChange, undoProgress, undoStart, undoStepTick, undoStop, undoSwap } from './undo';

describe('undo of publishing actions (§9.1)', () => {
    it('resets a generated post that had no record, and restores an existing record field by field', () => {
        expect(undoPostChange(postView())).toEqual({ channel: 'reset-post', request: { key: 'r:2027-07-01' } });
        const record = postView({ recorded: true, kind: 'blooper', title: 'Take 3', notes: 'n', status: 'in_progress', day: '2027-07-02' });
        expect(undoPostChange(record)).toEqual({
            channel: 'edit-post',
            request: {
                key: 'r:2027-07-01',
                songId: 'dm',
                kind: 'blooper',
                title: 'Take 3',
                notes: 'n',
                day: '2027-07-02',
                status: 'in_progress',
                progress: 'unshot',
                seriesId: null,
            },
        });
        expect(undoPostChange(postView({ key: '01J0000000000000000000000A', origin: 'added' })).channel).toBe('edit-post');
    });

    it('deletes an added post, and adds back a deleted one with its status', () => {
        expect(undoAdd('01J0000000000000000000000A')).toEqual({ channel: 'delete-post', request: { key: '01J0000000000000000000000A' } });
        expect(undoDelete(postView({ origin: 'added', song: null, status: 'done' }))).toEqual({
            channel: 'add-post',
            request: {
                day: '2027-07-01',
                songId: null,
                kind: 'guitar_playthrough',
                title: null,
                notes: null,
                status: 'done',
                seriesId: null,
            },
        });
        const picked = postView({ origin: 'added', song: null, clips: [{ linkId: 'clip', name: 'a.mov', missing: false }] });
        expect(undoDelete(picked).request).toMatchObject({ clipIds: ['clip'] });
    });

    it('puts a post back in the series it was in, with its record or when added again (Y7)', () => {
        const series = { id: '01KBY1HOUR1NSP1RAT10N00000', name: '1 Hour / 1 Inspiration', number: 2 };
        expect(undoPostChange(postView({ recorded: true, series })).request).toMatchObject({ seriesId: series.id });
        expect(undoDelete(postView({ origin: 'added', series })).request).toMatchObject({ seriesId: series.id });
    });

    it('takes back a stop with a start on the same day and the reverse, and a step tick with its status', () => {
        expect(undoStop('dm', '2027-08-16')).toEqual({ channel: 'start-promotion', request: { songId: 'dm', on: '2027-08-16' } });
        expect(undoStart('dm', '2027-07-01')).toEqual({ channel: 'stop-promotion', request: { songId: 'dm', on: '2027-07-01' } });
        expect(undoStepTick('step', 'todo')).toEqual({ channel: 'set-step-status', request: { stepId: 'step', status: 'todo' } });
    });

    it('finds the key of the post just added', () => {
        const added = postView({ key: '01J0000000000000000000000B', origin: 'added' });
        expect(addedKey([postView()], [postView(), added])).toBe('01J0000000000000000000000B');
        expect(addedKey([postView()], [postView()])).toBeNull();
    });

    it('puts videos back to their previous shoot or cut step in one command', () => {
        expect(undoProgress(['r:2027-07-01', 'r:2027-07-03'], 'unshot')).toEqual({
            channel: 'set-video-progress',
            request: { keys: ['r:2027-07-01', 'r:2027-07-03'], progress: 'unshot' },
        });
    });

    it('undoes a swap by swapping the same videos again', () => {
        expect(undoSwap('r:2027-07-01', 'r:2027-07-03')).toEqual({
            channel: 'swap-posts',
            request: { first: 'r:2027-07-01', second: 'r:2027-07-03' },
        });
    });
});
