import { POST_KINDS } from '../../../Domain/Publishing/PostKind';
import { Series } from '../../../Domain/Publishing/Series';
import { SeriesCadence } from '../../../Domain/Publishing/SeriesCadence';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import { SERIES_STATES } from '../../../Domain/Publishing/SeriesState';
import { Day } from '../../../Domain/Shared/Day';
import { NotFound, NotFoundSubject } from '../../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../../Domain/Shared/Id';
import { Instant } from '../../../Domain/Shared/Instant';
import type { SeriesRow } from './Rows';
import { RowValues } from './RowValues';
import type { SqliteDatabase } from './SqliteDatabase';

const SERIES_SELECT =
    'SELECT id, name, premise, rules, kind, features_songs, state, every_days, first_on, cadence_before, state_before_rhythm, created_at, updated_at FROM series';

const seriesOf = (row: SeriesRow): Series =>
    Series.restore({
        id: row.id as Id<'Series'>,
        name: row.name,
        premise: row.premise,
        rules: row.rules,
        kind: row.kind === null ? null : RowValues.oneOf(row.kind, POST_KINDS, 'post kind'),
        featuresSongs: row.features_songs === 1,
        state: RowValues.oneOf(row.state, SERIES_STATES, 'series state'),
        everyDays: row.every_days,
        firstOn: row.first_on === null ? null : Day.of(row.first_on),
        before: SeriesCadence.parse(row.cadence_before),
        stateBeforeRhythm:
            row.state_before_rhythm === null ? null : RowValues.oneOf(row.state_before_rhythm, SERIES_STATES, 'series state'),
        createdAt: Instant.of(row.created_at),
        updatedAt: Instant.of(row.updated_at),
    });

export class SqliteSeriesRepository implements SeriesRepository {
    constructor(private readonly database: SqliteDatabase) {}

    get(id: Id<'Series'>): Series {
        const row = this.database.get<SeriesRow>(`${SERIES_SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Series, id);
        }
        return seriesOf(row);
    }

    all(): Series[] {
        return this.database.all<SeriesRow>(`${SERIES_SELECT} ORDER BY created_at, id`).map(seriesOf);
    }

    add(series: Series): void {
        this.database.run(
            `INSERT INTO series (id, name, premise, rules, kind, features_songs, state, every_days, first_on, cadence_before, state_before_rhythm,
                created_at, updated_at)
                VALUES (:id, :name, :premise, :rules, :kind, :featuresSongs, :state, :everyDays, :firstOn, :cadenceBefore, :stateBeforeRhythm,
                :createdAt, :updatedAt)`,
            this.params(series),
        );
    }

    save(series: Series): void {
        this.database.run(
            `UPDATE series SET name = :name, premise = :premise, rules = :rules, kind = :kind, features_songs = :featuresSongs, state = :state,
                every_days = :everyDays, first_on = :firstOn, cadence_before = :cadenceBefore,
                state_before_rhythm = :stateBeforeRhythm, created_at = :createdAt, updated_at = :updatedAt
                WHERE id = :id`,
            this.params(series),
        );
    }

    delete(id: Id<'Series'>): void {
        this.database.run('DELETE FROM series WHERE id = :id', { id });
    }

    nameTaken(name: string, exceptId: Id<'Series'> | null): boolean {
        const folded = name.toLocaleLowerCase();
        return this.all().some((series) => series.id() !== exceptId && series.name().toLocaleLowerCase() === folded);
    }

    private params(series: Series): Record<string, string | number | null> {
        const data = series.toState();
        return {
            id: data.id,
            name: data.name,
            premise: data.premise,
            rules: data.rules,
            kind: data.kind,
            featuresSongs: data.featuresSongs ? 1 : 0,
            state: data.state,
            everyDays: data.everyDays,
            firstOn: data.firstOn?.toString() ?? null,
            cadenceBefore: SeriesCadence.format(data.before),
            stateBeforeRhythm: data.stateBeforeRhythm,
            createdAt: data.createdAt.toString(),
            updatedAt: data.updatedAt.toString(),
        };
    }
}
