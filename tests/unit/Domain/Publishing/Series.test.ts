import { describe, expect, it } from 'vitest';
import { EmptySeriesName } from '../../../../src/main/Domain/Publishing/Exception/EmptySeriesName';
import { SeriesCadenceOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/SeriesCadenceOutOfRange';
import { SeriesEnded } from '../../../../src/main/Domain/Publishing/Exception/SeriesEnded';
import { SeriesDayOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/SeriesDayOutOfRange';
import { SeriesShootSizeOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/SeriesShootSizeOutOfRange';
import { SeriesWithoutCadence } from '../../../../src/main/Domain/Publishing/Exception/SeriesWithoutCadence';
import { SeriesVideoOutsideCadence } from '../../../../src/main/Domain/Publishing/Exception/SeriesVideoOutsideCadence';
import { SeriesVideosFeedRhythm } from '../../../../src/main/Domain/Publishing/Exception/SeriesVideosFeedRhythm';
import { SeriesVideosInvalid } from '../../../../src/main/Domain/Publishing/Exception/SeriesVideosInvalid';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { Series, type SeriesFields } from '../../../../src/main/Domain/Publishing/Series';
import { SeriesCadence } from '../../../../src/main/Domain/Publishing/SeriesCadence';
import { SeriesState } from '../../../../src/main/Domain/Publishing/SeriesState';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';

const ID = '01J9ZQ3W4X5Y6Z7A8B9C0D0050' as Id<'Series'>;
const NOW = Instant.of('2026-12-07T08:00:00Z');
const day = (iso: string): Day => Day.of(iso);
const TODAY = day('2026-12-07');
const FIELDS: SeriesFields = {
    name: '1 Hour / 1 Inspiration',
    premise: null,
    rules: null,
    videos: [{ day: 1, kind: null }],
    videosPerShoot: 1,
};
const slots = (series: Series, from: string, until: string): string[] => {
    const cadence = series.cadence();
    return cadence === null ? [] : SeriesCadence.between(cadence, day(from), day(until)).map(String);
};

const weekly = (state: SeriesState = SeriesState.Active, first = '2026-12-08'): Series =>
    Series.create(ID, FIELDS, { first: day(first), everyDays: 7 }, state, TODAY, NOW);

describe('Series fields (Y1)', () => {
    it('trims the name, keeps the premise on one line, and refuses an empty name', () => {
        const series = Series.create(
            ID,
            {
                name: '  1 Hour   / 1 Inspiration ',
                premise: ' One hour,\n one idea. ',
                rules: '  ',
                videos: [{ day: 1, kind: PostKind.Performance }],
                videosPerShoot: 1,
            },
            { first: TODAY, everyDays: 7 },
            SeriesState.Pilot,
            TODAY,
            NOW,
        );
        expect([series.name(), series.premise(), series.rules(), series.kind()]).toEqual([
            '1 Hour / 1 Inspiration',
            'One hour, one idea.',
            null,
            PostKind.Performance,
        ]);
        expect(() => {
            series.describe({ ...FIELDS, name: '   ' }, NOW);
        }).toThrow(EmptySeriesName);
    });

    it('Y4 takes N from 1 to 28 and a first day from today to a year ahead', () => {
        const create = (first: string, everyDays: number): Series =>
            Series.create(ID, FIELDS, { first: day(first), everyDays }, SeriesState.Pilot, TODAY, NOW);
        expect(() => create('2026-12-08', 0)).toThrow(SeriesCadenceOutOfRange);
        expect(() => create('2026-12-08', 29)).toThrow(SeriesCadenceOutOfRange);
        expect(() => create('2026-12-06', 7)).toThrow(SeriesDayOutOfRange);
        expect(() => create('2027-12-08', 7)).toThrow(SeriesDayOutOfRange);
        expect(create('2027-12-07', 28).everyDays()).toBe(28);
    });
});

describe('Series states (Y2)', () => {
    it('Pause and End keep no cadence; going back needs a first day', () => {
        const series = weekly();
        series.changeState(SeriesState.Paused, TODAY, NOW);
        expect([series.state(), series.cadence()]).toEqual([SeriesState.Paused, null]);
        expect(() => {
            series.changeState(SeriesState.Active, TODAY, NOW);
        }).toThrow(SeriesWithoutCadence);
        series.changeState(SeriesState.Active, TODAY, NOW, { first: day('2026-12-10'), everyDays: 7 });
        expect([series.state(), series.cadence()?.first.toString()]).toEqual([SeriesState.Active, '2026-12-10']);
        series.changeState(SeriesState.Ended, TODAY, NOW);
        expect(series.state()).toBe(SeriesState.Ended);
    });

    it('accepts a first day from a year back to a year ahead, so an Undo can send back a day already past', () => {
        const series = weekly();
        series.reschedule({ first: day('2026-12-01'), everyDays: 7 }, TODAY, NOW);
        expect(series.cadence()?.first.toString()).toBe('2026-12-01');
        expect(() => {
            series.reschedule({ first: day('2025-12-06'), everyDays: 7 }, TODAY, NOW);
        }).toThrow(SeriesDayOutOfRange);
        expect(() => {
            series.reschedule({ first: day('2027-12-08'), everyDays: 7 }, TODAY, NOW);
        }).toThrow(SeriesDayOutOfRange);
    });

    it('reschedule sets the first day and N only, whatever was planned before', () => {
        const series = weekly(SeriesState.Pilot);
        series.reschedule({ first: day('2026-12-09'), everyDays: 3 }, TODAY, NOW);
        expect([series.cadence()?.first.toString(), series.everyDays()]).toEqual(['2026-12-09', 3]);
        expect(slots(series, '2026-12-07', '2026-12-20')).toEqual(['2026-12-09', '2026-12-12', '2026-12-15', '2026-12-18']);
        expect(slots(series, '2026-12-13', '2026-12-20')).toEqual(['2026-12-15', '2026-12-18']);
    });

    it('re-anchors an active or pilot series on a day, and a paused one stays without cadence', () => {
        const series = weekly();
        series.reanchor(day('2026-12-14'), TODAY, NOW);
        expect(series.cadence()?.first.toString()).toBe('2026-12-14');
        series.changeState(SeriesState.Paused, TODAY, NOW);
        series.reanchor(day('2026-12-15'), TODAY, NOW);
        expect(series.cadence()).toBeNull();
    });

    it('names the next slot after a day', () => {
        const series = weekly();
        expect(series.nextSlotAfter(day('2026-12-08'))?.toString()).toBe('2026-12-15');
        expect(series.nextSlotAfter(day('2026-12-01'))?.toString()).toBe('2026-12-08');
    });
});

describe('Series and the rhythm (Y8)', () => {
    it('feeding the rhythm makes it active and remembers its state; losing it brings the state and cadence back', () => {
        const series = weekly(SeriesState.Pilot);
        series.feedFromRhythm(NOW);
        expect(series.state()).toBe(SeriesState.Active);
        series.loseRhythm(NOW);
        expect([series.state(), series.cadence()?.first.toString()]).toEqual([SeriesState.Pilot, '2026-12-08']);
    });

    it('a series without a cadence goes back to paused', () => {
        const series = weekly();
        series.changeState(SeriesState.Paused, TODAY, NOW);
        series.feedFromRhythm(NOW);
        series.loseRhythm(NOW);
        expect([series.state(), series.cadence()]).toEqual([SeriesState.Paused, null]);
    });

    it('an ended series cannot feed the rhythm', () => {
        const series = weekly();
        series.changeState(SeriesState.Ended, TODAY, NOW);
        expect(() => {
            series.feedFromRhythm(NOW);
        }).toThrow(SeriesEnded);
    });
});

describe('Series videos per shoot (V14)', () => {
    it('takes 1 to 60 videos', () => {
        const of = (videosPerShoot: number): Series =>
            Series.create(ID, { ...FIELDS, videosPerShoot }, { first: TODAY, everyDays: 7 }, SeriesState.Active, TODAY, NOW);
        expect([of(1).videosPerShoot(), of(60).videosPerShoot()]).toEqual([1, 60]);
        for (const size of [0, 61, 1.5]) {
            expect(() => of(size)).toThrow(SeriesShootSizeOutOfRange);
        }
    });
});

describe('Series with several videos (Y1, Y4)', () => {
    const video = (dayOfPeriod: number) => ({ day: dayOfPeriod, kind: null });
    const two = (videos = [video(4), video(1)]): Series =>
        Series.create(ID, { ...FIELDS, videos }, { first: day('2026-12-08'), everyDays: 7 }, SeriesState.Active, TODAY, NOW);

    it('refuses no video, a shared day and a day outside 1 to N', () => {
        expect(() => two([])).toThrow(SeriesVideosInvalid);
        expect(() => two([video(1), video(1)])).toThrow(SeriesVideosInvalid);
        expect(() => two([video(0)])).toThrow(SeriesVideosInvalid);
        expect(() => two([video(1), video(8)])).toThrow(SeriesVideoOutsideCadence);
    });

    it('moves the first day to the next video when the first one goes', () => {
        const series = two();
        series.describe({ ...FIELDS, videos: [video(4)] }, NOW);
        expect([series.cadence()?.first.toString(), series.videos()]).toEqual(['2026-12-11', [video(1)]]);
    });

    it('refuses an N too small for its days, and the rhythm', () => {
        const series = two();
        expect(() => {
            series.changeState(SeriesState.Active, TODAY, NOW, { first: day('2026-12-08'), everyDays: 3 });
        }).toThrow(SeriesVideoOutsideCadence);
        expect(() => {
            series.feedFromRhythm(NOW);
        }).toThrow(SeriesVideosFeedRhythm);
    });
});
