import { describe, expect, it } from 'vitest';
import { postView, seriesListView, seriesView } from '../../testing/fixtures';
import { nextLine, postSeriesTitle, readyLine, rhythmChoices, seriesOptions, seriesSections, stateLine } from './list';

const next = (day: string) => ({ key: `e:x:${day}`, day, number: 1, progress: 'unshot' as const, kind: null });

describe('the series list (Series on screen)', () => {
    it('puts the rhythm series first, then pilots and active ones by next slot, paused by name, ended folded', () => {
        const performance = seriesListView().series[0] ?? seriesView();
        const late = seriesView({ id: 'late', name: 'Late', next: next('2027-07-20') });
        const soon = seriesView({ id: 'soon', name: 'Soon', state: 'pilot', next: next('2027-07-03') });
        const waiting = seriesView({ id: 'waiting', name: 'Waiting', state: 'pilot', next: null });
        const zebra = seriesView({ id: 'zebra', name: 'zebra', state: 'paused', firstOn: null, next: null });
        const alpha = seriesView({ id: 'alpha', name: 'Alpha', state: 'paused', firstOn: null, next: null });
        const gone = seriesView({ id: 'gone', name: 'Gone', state: 'ended', firstOn: null, next: null });
        const sections = seriesSections([late, gone, zebra, waiting, soon, alpha, performance]);
        expect(sections.live.map((series) => series.id)).toEqual([performance.id, 'soon', 'late', 'waiting']);
        expect(sections.paused.map((series) => series.id)).toEqual(['alpha', 'zebra']);
        expect(sections.ended.map((series) => series.id)).toEqual(['gone']);
    });

    it('says how far a pilot is (Y6)', () => {
        expect(stateLine(seriesView({ state: 'pilot', pilot: { made: 2, decisionDue: false, keepOn: null } }))).toEqual({
            key: 'series.state.pilot',
            made: 2,
            of: 3,
        });
        expect(stateLine(seriesView({ state: 'paused', pilot: { made: 1, decisionDue: false, keepOn: null } }))).toEqual({
            key: 'series.state.paused',
        });
    });

    it('warns below three episodes ready ahead, only while episodes come (Y12)', () => {
        expect(readyLine(seriesView({ readyAhead: 1 }))).toEqual({ ready: 1, of: 3 });
        expect(readyLine(seriesView({ readyAhead: 3 }))).toBeNull();
        expect(readyLine(seriesView({ readyAhead: 0, next: null }))).toBeNull();
        expect(readyLine(seriesView({ readyAhead: 0, state: 'paused' }))).toBeNull();
    });

    it('names the next episode with its number and whether it is shot', () => {
        expect(nextLine(seriesView())).toEqual({ key: 'series.next.unshot', day: '2027-07-06', n: 1 });
        expect(nextLine(seriesView({ next: { ...next('2027-07-06'), number: null, progress: 'cut', kind: null } }))).toEqual({
            key: 'series.next.cutUnnumbered',
            day: '2027-07-06',
            n: null,
        });
        expect(nextLine(seriesView({ next: null }))).toBeNull();
    });

    it('offers the series that are not ended, plus the post’s own (Y7)', () => {
        const live = seriesView({ id: 'live', name: 'Live' });
        const gone = seriesView({ id: 'gone', name: 'Gone', state: 'ended' });
        expect(seriesOptions([live, gone], null)).toEqual([{ id: 'live', name: 'Live' }]);
        expect(seriesOptions([live, gone], { id: 'gone', name: 'Gone', number: 3, severalVideos: false })).toEqual([
            { id: 'live', name: 'Live' },
            { id: 'gone', name: 'Gone' },
        ]);
        expect(rhythmChoices([live, gone]).map((series) => series.id)).toEqual(['live']);
    });

    it('titles a post with no title, kind or song after its series', () => {
        const series = { id: 's', name: '1 Hour / 1 Inspiration', number: 4, severalVideos: false };
        expect(postSeriesTitle(postView({ kind: null, song: null, series }))).toBe('1 Hour / 1 Inspiration');
        expect(postSeriesTitle(postView({ kind: null, series }))).toBeNull();
        expect(postSeriesTitle(postView({ song: null, series }))).toBeNull();
        expect(postSeriesTitle(postView({ kind: null, song: null, series: null }))).toBeNull();
    });
});
