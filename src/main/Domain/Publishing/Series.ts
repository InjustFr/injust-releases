import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { OptionalText } from '../Shared/OptionalText';
import { Title } from '../Shared/Title';
import { EmptySeriesName } from './Exception/EmptySeriesName';
import { SeriesEnded } from './Exception/SeriesEnded';
import { SeriesDayOutOfRange } from './Exception/SeriesDayOutOfRange';
import { SeriesWithoutCadence } from './Exception/SeriesWithoutCadence';
import type { PostKind } from './PostKind';
import { SeriesCadence, type Cadence, type SeriesPeriod } from './SeriesCadence';
import { PILOT_EPISODES, SERIES_DAY_RANGE, SERIES_NAME_MAX, SERIES_PREMISE_MAX, SERIES_RULES_MAX } from './SeriesConstants';
import { SeriesState, SeriesStates } from './SeriesState';

export interface SeriesFields {
    readonly name: string;
    readonly premise: string | null;
    readonly rules: string | null;
    readonly kind: PostKind | null;
    readonly featuresSongs: boolean;
}

export interface SeriesData {
    id: Id<'Series'>;
    name: string;
    premise: string | null;
    rules: string | null;
    kind: PostKind | null;
    featuresSongs: boolean;
    state: SeriesState;
    everyDays: number;
    firstOn: Day | null;
    before: readonly SeriesPeriod[];
    stateBeforeRhythm: SeriesState | null;
    createdAt: Instant;
    updatedAt: Instant;
}

export type IsSkipped = (day: Day) => boolean;

const fieldsOf = (raw: SeriesFields): SeriesFields => {
    const name = Title.normalize(raw.name, SERIES_NAME_MAX);
    if (name === '') {
        throw new EmptySeriesName();
    }
    const premise = raw.premise === null ? '' : Title.normalize(raw.premise, SERIES_PREMISE_MAX);
    return {
        name,
        premise: premise === '' ? null : premise,
        rules: OptionalText.of(raw.rules, SERIES_RULES_MAX),
        kind: raw.kind,
        featuresSongs: raw.featuresSongs,
    };
};

const checkedFirst = (first: Day, earliest: Day, today: Day): Day => {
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
            before: [],
            stateBeforeRhythm: null,
            createdAt: now,
            updatedAt: now,
        });
    }

    static restore(data: SeriesData): Series {
        return new Series({ ...data, before: [...data.before] });
    }

    toState(): SeriesData {
        return { ...this.data, before: [...this.data.before] };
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

    featuresSongs(): boolean {
        return this.data.featuresSongs;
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

    before(): readonly SeriesPeriod[] {
        return this.data.before;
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

    reschedule(cadence: Cadence, today: Day, isSkipped: IsSkipped, now: Instant): void {
        const everyDays = SeriesCadence.checkedEvery(cadence.everyDays);
        if (!SeriesStates.generates(this.data.state)) {
            this.data = { ...this.data, everyDays, updatedAt: now };
            return;
        }
        this.startCadence({ first: cadence.first, everyDays }, today, isSkipped, now);
    }

    changeState(state: SeriesState, today: Day, isSkipped: IsSkipped, now: Instant, cadence: Cadence | null = null): void {
        if (!SeriesStates.generates(state)) {
            this.closeOn(today, isSkipped);
            this.data = { ...this.data, state, updatedAt: now };
            return;
        }
        if (cadence !== null) {
            this.startCadence({ first: cadence.first, everyDays: SeriesCadence.checkedEvery(cadence.everyDays) }, today, isSkipped, now);
        }
        if (this.cadence() === null) {
            throw new SeriesWithoutCadence();
        }
        this.data = { ...this.data, state, updatedAt: now };
    }

    feedFromRhythm(today: Day, isSkipped: IsSkipped, now: Instant): void {
        if (this.data.state === SeriesState.Ended) {
            throw new SeriesEnded();
        }
        const stateBeforeRhythm = this.cadence() === null ? SeriesState.Paused : this.data.state;
        this.closeOn(today, isSkipped, true);
        this.data = { ...this.data, state: SeriesState.Active, stateBeforeRhythm, updatedAt: now };
    }

    loseRhythm(today: Day, now: Instant): void {
        const previous = this.data.before.at(-1);
        const state = this.data.stateBeforeRhythm;
        if (state !== null && SeriesStates.generates(state) && previous?.last.equals(today) === true) {
            this.data = {
                ...this.data,
                state,
                stateBeforeRhythm: null,
                everyDays: previous.everyDays,
                firstOn: previous.first,
                before: this.data.before.slice(0, -1),
                updatedAt: now,
            };
            return;
        }
        this.data = { ...this.data, state: SeriesState.Paused, firstOn: null, stateBeforeRhythm: null, updatedAt: now };
    }

    slots(until: Day, isSkipped: IsSkipped): Day[] {
        const days = this.allDays(until);
        return this.data.state === SeriesState.Pilot ? Series.pilotOf(days, isSkipped) : days;
    }

    pilotMade(today: Day, isSkipped: IsSkipped): number {
        return Series.pilotOf(this.allDays(today), isSkipped).filter((day) => !isSkipped(day)).length;
    }

    nextSlotAfter(day: Day): Day | null {
        const cadence = this.cadence();
        return cadence === null ? null : SeriesCadence.nextAfter(cadence, day);
    }

    private static pilotOf(days: readonly Day[], isSkipped: IsSkipped): Day[] {
        const pilot: Day[] = [];
        let made = 0;
        for (const day of days) {
            if (made === PILOT_EPISODES) {
                break;
            }
            pilot.push(day);
            made += isSkipped(day) ? 0 : 1;
        }
        return pilot;
    }

    private allDays(until: Day): Day[] {
        const cadence = this.cadence();
        return [
            ...this.data.before.flatMap((period) => SeriesCadence.days(period, period.last, until)),
            ...(cadence === null ? [] : SeriesCadence.days(cadence, null, until)),
        ];
    }

    private closeOn(day: Day, isSkipped: IsSkipped, keepEmpty = false): void {
        const cadence = this.cadence();
        if (cadence === null) {
            return;
        }
        const pilotEnd = this.data.state === SeriesState.Pilot ? this.pilotEndBy(day, isSkipped) : null;
        const last = pilotEnd?.isBefore(day) === true ? pilotEnd : day;
        this.data = { ...this.data, firstOn: null, before: SeriesCadence.closed(this.data.before, cadence, last, keepEmpty) };
    }

    private pilotEndBy(day: Day, isSkipped: IsSkipped): Day | null {
        const pilot = Series.pilotOf(this.allDays(day), isSkipped);
        return pilot.filter((slot) => !isSkipped(slot)).length === PILOT_EPISODES ? (pilot.at(-1) ?? null) : null;
    }

    private startCadence(next: Cadence, today: Day, isSkipped: IsSkipped, now: Instant): void {
        const current = this.cadence();
        if (SeriesCadence.same(current, next)) {
            return;
        }
        if (current !== null) {
            this.closeOn(next.first.plus(-1), isSkipped);
        }
        const rejoined = SeriesCadence.rejoined(this.data.before, next);
        const cadence = rejoined?.current ?? { first: checkedFirst(next.first, today.plus(1), today), everyDays: next.everyDays };
        this.data = {
            ...this.data,
            before: rejoined?.periods ?? this.data.before,
            everyDays: cadence.everyDays,
            firstOn: cadence.first,
            updatedAt: now,
        };
    }
}
