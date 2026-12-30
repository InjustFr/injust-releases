import { describe, expect, it } from 'vitest';
import { seriesView } from '../../testing/fixtures';
import { blankSeriesForm, createRequest, editRequest, seriesFormOf, showsCadence } from './form';

describe('the series form', () => {
    it('starts a new series as a pilot, every 7 days from tomorrow', () => {
        const form = blankSeriesForm('2027-07-01');
        expect(form).toMatchObject({ everyDays: 7, firstOn: '2027-07-02', pilot: true });
        expect(
            createRequest({ ...form, name: ' 1 Hour ', premise: ' ', rules: 'One hour.', videos: [{ day: 1, kind: 'blooper' }] }),
        ).toEqual({
            name: ' 1 Hour ',
            premise: null,
            rules: 'One hour.',
            videos: [{ day: 1, kind: 'blooper' }],
            videosPerShoot: 1,
            everyDays: 7,
            firstOn: '2027-07-02',
            state: 'pilot',
        });
        expect(createRequest({ ...form, pilot: false })?.state).toBe('active');
        expect(createRequest({ ...form, firstOn: null })).toBeNull();
    });

    it('sends no cadence when it did not change, so the series keeps it (Y4)', () => {
        const series = seriesView({ firstOn: '2027-06-01', everyDays: 7 });
        const form = seriesFormOf(series, '2027-07-01');
        expect(form.firstOn).toBe('2027-07-06');
        const request = editRequest(series, form, { ...form, name: 'Renamed' });
        expect(request).not.toHaveProperty('everyDays');
        expect(request).not.toHaveProperty('firstOn');
        expect(request).toMatchObject({ seriesId: series.id, name: 'Renamed' });
    });

    it('sends the new cadence with its first day when N or the day changed (Y4)', () => {
        const series = seriesView({ firstOn: '2027-06-01', everyDays: 7 });
        const form = seriesFormOf(series, '2027-07-01');
        expect(editRequest(series, form, { ...form, everyDays: 3 })).toMatchObject({ everyDays: 3, firstOn: '2027-07-06' });
        expect(editRequest(series, form, { ...form, firstOn: '2027-07-08' })).toMatchObject({ everyDays: 7, firstOn: '2027-07-08' });
    });

    it('never sends a cadence for the rhythm series or a series without one (Y8)', () => {
        const rhythm = seriesView({ feedsRhythm: true, firstOn: null });
        const paused = seriesView({ state: 'paused', firstOn: null });
        expect(showsCadence(rhythm)).toBe(false);
        expect(showsCadence(paused)).toBe(false);
        const form = seriesFormOf(rhythm, '2027-07-01');
        expect(editRequest(rhythm, form, { ...form, everyDays: 3 })).not.toHaveProperty('everyDays');
    });
});
