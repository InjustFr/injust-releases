import { describe, expect, it } from 'vitest';
import { EmptySeriesName } from '../../../../src/main/Domain/Publishing/Exception/EmptySeriesName';
import { SeriesCadenceOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/SeriesCadenceOutOfRange';
import { SeriesEnded } from '../../../../src/main/Domain/Publishing/Exception/SeriesEnded';
import { SeriesDayOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/SeriesDayOutOfRange';
import { SeriesWithoutCadence } from '../../../../src/main/Domain/Publishing/Exception/SeriesWithoutCadence';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { Series, type IsSkipped, type SeriesFields } from '../../../../src/main/Domain/Publishing/Series';
import { SeriesCadence } from '../../../../src/main/Domain/Publishing/SeriesCadence';
import { SeriesState } from '../../../../src/main/Domain/Publishing/SeriesState';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';

const ID = '01J9ZQ3W4X5Y6Z7A8B9C0D0050' as Id<'Series'>;
const NOW = Instant.of('2026-12-07T08:00:00Z');
const day = (iso: string): Day => Day.of(iso);
const TODAY = day('2026-12-07');
const none: IsSkipped = () => false;
const FIELDS: SeriesFields = { name: '1 Hour / 1 Inspiration', premise: null, rules: null, kind: null, featuresSongs: false };
const days = (series: Series, until: string, isSkipped: IsSkipped = none): string[] =>
    series.slots(day(until), isSkipped).map((slot) => slot.toString());

const weekly = (state: SeriesState = SeriesState.Active, first = '2026-12-08'): Series =>
    Series.create(ID, FIELDS, { first: day(first), everyDays: 7 }, state, TODAY, NOW);
const running = (first: string): Series =>
    Series.restore({
        ...weekly().toState(),
        firstOn: day(first),
    });

describe('Series fields (Y1)', () => {
    it('trims the name, keeps the premise on one line, and refuses an empty name', () => {
        const series = Series.create(
            ID,
            {
                name: '  1 Hour   / 1 Inspiration ',
                premise: ' One hour,\n one idea. ',
                rules: '  ',
                kind: PostKind.Performance,
                featuresSongs: true,
            },
            { first: TODAY, everyDays: 7 },
            SeriesState.Pilot,
            TODAY,
            NOW,
        );
        expect([series.name(), series.premise(), series.rules(), series.kind(), series.featuresSongs()]).toEqual([
            '1 Hour / 1 Inspiration',
            'One hour, one idea.',
            null,
            PostKind.Performance,
            true,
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
    it('Pause and End close the cadence on today: today’s slot stays, the later ones go', () => {
        const series = running('2026-11-30');
        series.changeState(SeriesState.Paused, day('2026-12-14'), none, NOW);
        expect(series.cadence()).toBeNull();
        expect(days(series, '2027-01-31')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14']);
        series.changeState(SeriesState.Ended, day('2026-12-20'), none, NOW);
        expect([series.state(), days(series, '2027-01-31')]).toEqual([SeriesState.Ended, ['2026-11-30', '2026-12-07', '2026-12-14']]);
    });

    it('going back to pilot or active needs a cadence', () => {
        const series = weekly();
        series.changeState(SeriesState.Paused, TODAY, none, NOW);
        expect(() => {
            series.changeState(SeriesState.Active, TODAY, none, NOW);
        }).toThrow(SeriesWithoutCadence);
        series.changeState(SeriesState.Active, TODAY, none, NOW, { first: day('2026-12-15'), everyDays: 3 });
        expect([series.state(), days(series, '2026-12-21')]).toEqual([SeriesState.Active, ['2026-12-15', '2026-12-18', '2026-12-21']]);
    });

    it('Y3 creates a paused or ended series with its N and no cadence, so a delete of one can be undone; a pilot or active one needs a first day', () => {
        const paused = Series.create(ID, FIELDS, { first: null, everyDays: 3 }, SeriesState.Paused, TODAY, NOW);
        expect([paused.state(), paused.everyDays(), paused.cadence()]).toEqual([SeriesState.Paused, 3, null]);
        expect(Series.create(ID, FIELDS, { first: TODAY, everyDays: 7 }, SeriesState.Ended, TODAY, NOW).cadence()).toBeNull();
        expect(() => Series.create(ID, FIELDS, { first: null, everyDays: 7 }, SeriesState.Pilot, TODAY, NOW)).toThrow(SeriesWithoutCadence);
    });

    it('a pilot that closes ends at its last pilot slot, so nothing appears after the pilot', () => {
        const series = weekly(SeriesState.Pilot, '2026-12-08');
        series.changeState(SeriesState.Paused, day('2027-01-10'), none, NOW);
        expect(SeriesCadence.format(series.before())).toBe('2026-12-08:7:2026-12-22');
    });
});

describe('Series cadence changes (Y4)', () => {
    it('keeps the current cadence until the day before the new first day, and stores the closed one', () => {
        const series = weekly(SeriesState.Active, '2026-12-08');
        series.reschedule({ first: day('2026-12-24'), everyDays: 3 }, day('2026-12-16'), none, NOW);
        expect(days(series, '2026-12-30')).toEqual(['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-24', '2026-12-27', '2026-12-30']);
        const raw = SeriesCadence.format(series.before());
        expect(raw).toBe('2026-12-08:7:2026-12-23');
        expect(SeriesCadence.format(SeriesCadence.parse(raw))).toBe(raw);
        expect(SeriesCadence.parse('')).toEqual([]);
    });

    it('drops a closed cadence that holds no slot', () => {
        const series = weekly(SeriesState.Active, '2026-12-20');
        series.reschedule({ first: day('2026-12-10'), everyDays: 2 }, TODAY, none, NOW);
        expect([series.before(), days(series, '2026-12-14')]).toEqual([[], ['2026-12-10', '2026-12-12', '2026-12-14']]);
    });

    it('Pause then Resume on the next slot leaves no trace', () => {
        const series = running('2026-11-30');
        const before = series.toState();
        series.changeState(SeriesState.Paused, day('2026-12-16'), none, NOW);
        series.changeState(SeriesState.Active, day('2026-12-16'), none, NOW, { first: day('2026-12-21'), everyDays: 7 });
        expect({ ...series.toState(), updatedAt: null }).toEqual({ ...before, updatedAt: null });
    });

    it('accepts a first day before tomorrow only when it rejoins the last closed cadence, so an edit’s Undo is exact', () => {
        const series = running('2026-11-30');
        const before = series.toState();
        series.reschedule({ first: day('2026-12-20'), everyDays: 3 }, day('2026-12-16'), none, NOW);
        series.reschedule({ first: day('2026-11-30'), everyDays: 7 }, day('2026-12-16'), none, NOW);
        expect({ ...series.toState(), updatedAt: null }).toEqual({ ...before, updatedAt: null });
        expect(() => {
            series.reschedule({ first: day('2026-12-01'), everyDays: 7 }, day('2026-12-16'), none, NOW);
        }).toThrow(SeriesDayOutOfRange);
        expect(() => {
            series.reschedule({ first: day('2026-12-16'), everyDays: 2 }, day('2026-12-16'), none, NOW);
        }).toThrow(SeriesDayOutOfRange);
    });
});

describe('Series pilot (Y6)', () => {
    it('generates slots until three are not skipped; skipping one adds the next', () => {
        const series = weekly(SeriesState.Pilot, '2026-12-08');
        expect(days(series, '2027-02-28')).toEqual(['2026-12-08', '2026-12-15', '2026-12-22']);
        const skipped: IsSkipped = (slot) => slot.equals(day('2026-12-15'));
        expect(days(series, '2027-02-28', skipped)).toEqual(['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
        expect([series.pilotMade(day('2026-12-22'), skipped), series.pilotMade(day('2026-12-29'), skipped)]).toEqual([2, 3]);
    });

    it('Keep it closes the pilot on its third slot, so a late decision leaves no missed episode between them', () => {
        const late = weekly(SeriesState.Pilot, '2026-12-08');
        late.changeState(SeriesState.Active, day('2027-01-02'), none, NOW, { first: day('2027-01-05'), everyDays: 7 });
        expect(days(late, '2027-01-12')).toEqual(['2026-12-08', '2026-12-15', '2026-12-22', '2027-01-05', '2027-01-12']);
        const onTime = weekly(SeriesState.Pilot, '2026-12-08');
        onTime.changeState(SeriesState.Active, day('2026-12-23'), none, NOW, { first: day('2026-12-29'), everyDays: 7 });
        expect([onTime.before(), onTime.cadence()?.first.toString()]).toEqual([[], '2026-12-08']);
    });
});

describe('Series and the rhythm (Y8)', () => {
    it('the chosen series becomes active with no cadence of its own; losing the rhythm the same day rejoins its cadence', () => {
        const series = running('2026-11-30');
        const before = series.toState();
        series.feedFromRhythm(day('2026-12-16'), none, NOW);
        expect([series.state(), series.cadence(), days(series, '2027-01-31')]).toEqual([
            SeriesState.Active,
            null,
            ['2026-11-30', '2026-12-07', '2026-12-14'],
        ]);
        series.loseRhythm(day('2026-12-16'), NOW);
        expect({ ...series.toState(), updatedAt: null }).toEqual({ ...before, updatedAt: null });
    });

    it('a series that had not started yet gets its cadence back when it loses the rhythm the same day', () => {
        const series = weekly(SeriesState.Active, '2026-12-14');
        const before = series.toState();
        series.feedFromRhythm(TODAY, none, NOW);
        expect(days(series, '2027-01-31')).toEqual([]);
        series.loseRhythm(TODAY, NOW);
        expect({ ...series.toState(), updatedAt: null }).toEqual({ ...before, updatedAt: null });
    });

    it('a pilot fed by the rhythm and given it back the same day is a pilot again, so its pilot still ends at 3', () => {
        const series = Series.restore({ ...weekly(SeriesState.Pilot).toState(), firstOn: day('2026-11-30') });
        const before = series.toState();
        series.feedFromRhythm(day('2026-12-06'), none, NOW);
        series.loseRhythm(day('2026-12-06'), NOW);
        expect({ ...series.toState(), updatedAt: null }).toEqual({ ...before, updatedAt: null });
        expect(days(series, '2027-01-31')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14']);
    });

    it('a series paused today, fed by the rhythm and given it back the same day stays paused', () => {
        const series = running('2026-11-30');
        series.changeState(SeriesState.Paused, day('2026-12-06'), none, NOW);
        const before = series.toState();
        series.feedFromRhythm(day('2026-12-06'), none, NOW);
        series.loseRhythm(day('2026-12-06'), NOW);
        expect({ ...series.toState(), updatedAt: null }).toEqual({ ...before, updatedAt: null });
    });

    it('an ended series cannot feed the rhythm', () => {
        const series = running('2026-11-30');
        series.changeState(SeriesState.Ended, day('2026-12-06'), none, NOW);
        expect(() => {
            series.feedFromRhythm(day('2026-12-06'), none, NOW);
        }).toThrow(SeriesEnded);
    });

    it('a series that loses the rhythm on a later day is paused', () => {
        const series = running('2026-11-30');
        series.feedFromRhythm(day('2026-12-16'), none, NOW);
        series.loseRhythm(day('2026-12-20'), NOW);
        expect([series.state(), series.cadence()]).toEqual([SeriesState.Paused, null]);
    });
});
