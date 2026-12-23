import { SHOOT_BATCH_MAX, SHOOT_BATCH_MIN } from '../Preferences/PublishingSettings';
import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { OptionalText } from '../Shared/OptionalText';
import { Title } from '../Shared/Title';
import { EmptySeriesName } from './Exception/EmptySeriesName';
import { SeriesEnded } from './Exception/SeriesEnded';
import { SeriesDayOutOfRange } from './Exception/SeriesDayOutOfRange';
import { SeriesShootSizeOutOfRange } from './Exception/SeriesShootSizeOutOfRange';
import { SeriesWithoutCadence } from './Exception/SeriesWithoutCadence';
import type { PostKind } from './PostKind';
import { SeriesCadence, type Cadence } from './SeriesCadence';
import { SERIES_DAY_RANGE, SERIES_NAME_MAX, SERIES_PREMISE_MAX, SERIES_RULES_MAX } from './SeriesConstants';
import { SeriesState, SeriesStates } from './SeriesState';

export interface SeriesFields {
    readonly name: string;
    readonly premise: string | null;
    readonly rules: string | null;
    readonly kind: PostKind | null;
    readonly videosPerShoot: number;
}

export interface SeriesData {
    id: Id<'Series'>;
    name: string;
    premise: string | null;
    rules: string | null;
    kind: PostKind | null;
    videosPerShoot: number;
    state: SeriesState;
    everyDays: number;
    firstOn: Day | null;
    stateBeforeRhythm: SeriesState | null;
    createdAt: Instant;
    updatedAt: Instant;
}

const fieldsOf = (raw: SeriesFields): SeriesFields => {
    const name = Title.normalize(raw.name, SERIES_NAME_MAX);
    if (name === '') {
        throw new EmptySeriesName();
    }
    const size = raw.videosPerShoot;
    if (!Number.isInteger(size) || size < SHOOT_BATCH_MIN || size > SHOOT_BATCH_MAX) {
        throw new SeriesShootSizeOutOfRange();
    }
    const premise = raw.premise === null ? '' : Title.normalize(raw.premise, SERIES_PREMISE_MAX);
    return {
        name,
        premise: premise === '' ? null : premise,
        rules: OptionalText.of(raw.rules, SERIES_RULES_MAX),
        kind: raw.kind,
        videosPerShoot: size,
    };
};

const checkedFirst = (first: Day, today: Day, earliest: Day = today.plus(-SERIES_DAY_RANGE)): Day => {
    if (first.isBefore(earliest) || today.daysUntil(first) > SERIES_DAY_RANGE) {
        throw new SeriesDayOutOfRange();
    }
    return first;
};

export class Series {
    private constructor(private data: SeriesData) {}

    static create(
        id: Id<'Series'>,
        raw: SeriesFields,
        cadence: { readonly first: Day | null; readonly everyDays: number },
        state: SeriesState,
        today: Day,
        now: Instant,
    ): Series {
        const generates = SeriesStates.generates(state);
        if (generates && cadence.first === null) {
            throw new SeriesWithoutCadence();
        }
        return new Series({
            id,
            ...fieldsOf(raw),
            state,
            everyDays: SeriesCadence.checkedEvery(cadence.everyDays),
            firstOn: generates && cadence.first !== null ? checkedFirst(cadence.first, today, today) : null,
            stateBeforeRhythm: null,
            createdAt: now,
            updatedAt: now,
        });
    }

    static restore(data: SeriesData): Series {
        return new Series({ ...data });
    }

    toState(): SeriesData {
        return { ...this.data };
    }

    id(): Id<'Series'> {
        return this.data.id;
    }

    name(): string {
        return this.data.name;
    }

    premise(): string | null {
        return this.data.premise;
    }

    rules(): string | null {
        return this.data.rules;
    }

    kind(): PostKind | null {
        return this.data.kind;
    }

    videosPerShoot(): number {
        return this.data.videosPerShoot;
    }

    state(): SeriesState {
        return this.data.state;
    }

    everyDays(): number {
        return this.data.everyDays;
    }

    cadence(): Cadence | null {
        return this.data.firstOn === null ? null : { first: this.data.firstOn, everyDays: this.data.everyDays };
    }

    createdAt(): Instant {
        return this.data.createdAt;
    }

    updatedAt(): Instant {
        return this.data.updatedAt;
    }

    describe(raw: SeriesFields, now: Instant): void {
        this.data = { ...this.data, ...fieldsOf(raw), updatedAt: now };
    }

    reschedule(cadence: Cadence, today: Day, now: Instant): void {
        const everyDays = SeriesCadence.checkedEvery(cadence.everyDays);
        const firstOn = SeriesStates.generates(this.data.state) ? checkedFirst(cadence.first, today) : this.data.firstOn;
        this.data = { ...this.data, everyDays, firstOn, updatedAt: now };
    }

    reanchor(first: Day | null, today: Day, now: Instant): void {
        if (first !== null && SeriesStates.generates(this.data.state)) {
            this.data = { ...this.data, firstOn: checkedFirst(first, today), updatedAt: now };
        }
    }

    changeState(state: SeriesState, today: Day, now: Instant, cadence: Cadence | null = null): void {
        if (!SeriesStates.generates(state)) {
            this.data = { ...this.data, state, firstOn: null, updatedAt: now };
            return;
        }
        if (cadence !== null) {
            this.data = {
                ...this.data,
                everyDays: SeriesCadence.checkedEvery(cadence.everyDays),
                firstOn: checkedFirst(cadence.first, today),
            };
        }
        if (this.data.firstOn === null) {
            throw new SeriesWithoutCadence();
        }
        this.data = { ...this.data, state, updatedAt: now };
    }

    feedFromRhythm(now: Instant): void {
        if (this.data.state === SeriesState.Ended) {
            throw new SeriesEnded();
        }
        const stateBeforeRhythm = this.data.firstOn === null ? SeriesState.Paused : this.data.state;
        this.data = { ...this.data, state: SeriesState.Active, stateBeforeRhythm, updatedAt: now };
    }

    loseRhythm(now: Instant): void {
        const state = this.data.stateBeforeRhythm;
        const resumes = state !== null && SeriesStates.generates(state) && this.data.firstOn !== null;
        this.data = {
            ...this.data,
            state: resumes ? state : SeriesState.Paused,
            firstOn: resumes ? this.data.firstOn : null,
            stateBeforeRhythm: null,
            updatedAt: now,
        };
    }

    nextSlotAfter(day: Day): Day | null {
        const cadence = this.cadence();
        return cadence === null ? null : SeriesCadence.nextAfter(cadence, day);
    }
}
