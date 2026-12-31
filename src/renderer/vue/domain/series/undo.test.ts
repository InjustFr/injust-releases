import { describe, expect, it } from 'vitest';
import { seriesListView, seriesView } from '../../testing/fixtures';
import { createdId, undoChooseRhythm, undoCreate, undoDelete, undoEdit, undoState } from './undo';

describe('series undo is one command', () => {
    const series = seriesView({
        premise: 'One hour.',
        rules: 'No edit.',
        videos: [{ day: 1, kind: 'blooper' }],
        firstOn: '2027-06-01',
        everyDays: 7,
    });

    it('edits back the previous fields, and the previous cadence only when it changed', () => {
        const fields = {
            name: '1 Hour / 1 Inspiration',
            premise: 'One hour.',
            rules: 'No edit.',
            videos: [{ day: 1, kind: 'blooper' as const }],
            videosPerShoot: 1,
        };
        expect(undoEdit(series, { seriesId: series.id, ...fields, name: 'New' }, [])).toEqual({
            channel: 'edit-series',
            request: { seriesId: series.id, ...fields, days: [] },
        });
        expect(undoEdit(series, { seriesId: series.id, ...fields, everyDays: 3, firstOn: '2027-07-06' }, [])).toEqual({
            channel: 'edit-series',
            request: { seriesId: series.id, ...fields, everyDays: 7, firstOn: '2027-06-01', days: [] },
        });
    });

    it('moves the state back with the previous cadence, which rejoins it (Y4)', () => {
        const days = [{ key: 'r:a', day: '2027-06-02', covers: null, from: null }];
        expect(undoState(series, days)).toEqual({
            channel: 'set-series-state',
            request: { seriesId: series.id, state: 'active', firstOn: '2027-06-01', everyDays: 7, days },
        });
        expect(undoState(seriesView({ state: 'paused', firstOn: null }), [])).toEqual({
            channel: 'set-series-state',
            request: { seriesId: series.id, state: 'paused', days: [] },
        });
    });

    it('deletes a created series, found by its name', () => {
        const after = seriesListView({ series: [seriesView({ id: 'new', name: '1 hour / 1 inspiration' })] });
        expect(createdId(after, ' 1 Hour   / 1 Inspiration ')).toBe('new');
        expect(undoCreate('new')).toEqual({ channel: 'delete-series', request: { seriesId: 'new' } });
    });

    it('creates a deleted series again from its next slot from today, or as it was, with no cadence, when paused or ended (Y3)', () => {
        expect(undoDelete(series, '2027-07-01')).toEqual({
            channel: 'create-series',
            request: {
                name: series.name,
                premise: 'One hour.',
                rules: 'No edit.',
                videos: [{ day: 1, kind: 'blooper' }],
                videosPerShoot: 1,
                everyDays: 7,
                firstOn: '2027-07-06',
                state: 'active',
            },
        });
        expect(undoDelete(seriesView({ state: 'pilot', firstOn: '2027-07-06' }), '2027-07-01').request).toMatchObject({ state: 'pilot' });
        expect(undoDelete({ ...series, state: 'paused', firstOn: null, everyDays: 3 }, '2027-07-01').request).toEqual({
            name: series.name,
            premise: 'One hour.',
            rules: 'No edit.',
            videos: [{ day: 1, kind: 'blooper' }],
            videosPerShoot: 1,
            everyDays: 3,
            state: 'paused',
        });
    });

    it('gives the rhythm back to the series it fed', () => {
        expect(undoChooseRhythm(seriesListView())).toEqual({
            channel: 'choose-rhythm-series',
            request: { seriesId: '01KBY0PERF0RMANCE000000000' },
        });
        expect(undoChooseRhythm(seriesListView({ rhythmSeries: null }))).toEqual({
            channel: 'choose-rhythm-series',
            request: { seriesId: null },
        });
    });
});
