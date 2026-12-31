import { describe, expect, it } from 'vitest';
import { postView } from '../../testing/fixtures';
import { undoAdd, undoDelete, undoMove, undoPostChange, undoProgress, undoStart, undoStepTick, undoStop, undoSwap } from './undo';

describe('undo of publishing actions (§9.1)', () => {
    it('restores a post field by field', () => {
        const record = postView({ kind: 'blooper', title: 'Take 3', notes: 'n', status: 'in_progress', day: '2027-07-02' });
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

    it('writes the days back for a move, removes an added post, and adds back a deleted one on its day', () => {
        const left = { day: '2027-07-05', status: 'todo' as const };
        const days = [{ key: 'r:01J0000000000000000000000C', day: '2027-07-03', left, blankAsOf: null }];
        const series = { id: '01KBY1HOUR1NSP1RAT10N00000', firstOn: '2027-07-01', kept: [] };
        expect(undoMove({ days, series })).toEqual({ channel: 'restore-post-days', request: { days, remove: null, series } });
        expect(undoAdd({ key: '01J0000000000000000000000A', left, days })).toEqual({
            channel: 'restore-post-days',
            request: { days, remove: { key: '01J0000000000000000000000A', left }, series: null },
        });
        expect(undoAdd({ key: null, left: null, days })).toBeNull();
        expect(undoDelete(postView({ origin: 'added', song: null, status: 'done' }), { days })).toEqual({
            channel: 'add-post',
            request: {
                day: '2027-07-01',
                songId: null,
                kind: 'guitar_playthrough',
                title: null,
                notes: null,
                status: 'done',
                seriesId: null,
                days,
            },
        });
        const picked = postView({ origin: 'added', song: null, clips: [{ linkId: 'clip', name: 'a.mov', missing: false }] });
        expect(undoDelete(picked, { days: [] }).request).toMatchObject({ clipIds: ['clip'] });
    });

    it('puts a post back in the series it was in, with its record or when added again (Y7)', () => {
        const series = { id: '01KBY1HOUR1NSP1RAT10N00000', name: '1 Hour / 1 Inspiration', number: 2, severalVideos: false };
        expect(undoPostChange(postView({ series })).request).toMatchObject({ seriesId: series.id });
        expect(undoDelete(postView({ origin: 'added', series }), { days: [] }).request).toMatchObject({ seriesId: series.id });
    });

    it('takes back a stop with a start on the same day and the reverse, and a step tick with its status', () => {
        expect(undoStop('dm', '2027-08-16')).toEqual({ channel: 'start-promotion', request: { songId: 'dm', on: '2027-08-16' } });
        expect(undoStart('dm', '2027-07-01')).toEqual({ channel: 'stop-promotion', request: { songId: 'dm', on: '2027-07-01' } });
        expect(undoStepTick('step', 'todo')).toEqual({ channel: 'set-step-status', request: { stepId: 'step', status: 'todo' } });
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
