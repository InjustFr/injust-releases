import type { Release } from '../../Catalog/Domain/Release';
import type { Day } from '../../Shared/Domain/Day';
import { MarkType, type PromotionMark } from './PromotionMark';

export interface CampaignStart {
    readonly day: Day;
    readonly release: Release;
}

export const PromotionState = {
    None: 'none',
    Waiting: 'waiting',
    Active: 'active',
    Stopped: 'stopped',
} as const;
export type PromotionState = (typeof PromotionState)[keyof typeof PromotionState];

export interface PromotionStatus {
    readonly state: PromotionState;
    readonly since: Day | null;
    readonly stopsOn: Day | null;
    readonly joinsOn: Day | null;
    readonly joinsWith: Release | null;
    readonly stoppedOn: Day | null;
    readonly backOn: Day | null;
    readonly backWith: Release | null;
}

interface TimelineEvent {
    readonly day: Day;
    readonly rank: number;
    readonly at: number;
    readonly start: boolean;
    readonly release: Release | null;
}

const CAMPAIGN = 0;
const HAND_START = 1;
const HAND_STOP = 2;

const NONE: PromotionStatus = {
    state: PromotionState.None,
    since: null,
    stopsOn: null,
    joinsOn: null,
    joinsWith: null,
    stoppedOn: null,
    backOn: null,
    backWith: null,
};

const releaseKey = (event: TimelineEvent): string => event.release?.id() ?? '';

const compare = (a: TimelineEvent, b: TimelineEvent): number =>
    b.day.daysUntil(a.day) ||
    a.rank - b.rank ||
    a.at - b.at ||
    (releaseKey(a) < releaseKey(b) ? -1 : releaseKey(a) > releaseKey(b) ? 1 : 0);

interface Change {
    readonly day: Day;
    readonly active: boolean;
    readonly last: TimelineEvent;
}

export class PromotionTimeline {
    private constructor(
        private readonly events: readonly TimelineEvent[],
        private readonly shelvedOn: Day | null,
    ) {}

    static of(marks: readonly PromotionMark[], starts: readonly CampaignStart[], shelvedOn: Day | null): PromotionTimeline {
        const events: TimelineEvent[] = [
            ...starts.map((start) => ({ day: start.day, rank: CAMPAIGN, at: 0, start: true, release: start.release })),
            ...marks.map((mark) => ({
                day: mark.day,
                rank: mark.mark === MarkType.Start ? HAND_START : HAND_STOP,
                at: mark.createdAt.epochMs(),
                start: mark.mark === MarkType.Start,
                release: null,
            })),
        ];
        return new PromotionTimeline(events.sort(compare), shelvedOn);
    }

    isShelvedOn(day: Day): boolean {
        return this.shelvedOn !== null && !this.shelvedOn.isAfter(day);
    }

    isActive(day: Day): boolean {
        if (this.isShelvedOn(day)) {
            return false;
        }
        return this.lastOnOrBefore(day)?.start === true;
    }

    activeSince(day: Day): Day | null {
        let since: Day | null = null;
        for (const event of this.events) {
            if (event.day.isAfter(day)) {
                break;
            }
            since = event.start ? (since ?? event.day) : null;
        }
        return since;
    }

    firstStart(): Day | null {
        return this.events.find((event) => event.start)?.day ?? null;
    }

    state(today: Day): PromotionStatus {
        if (this.isShelvedOn(today)) {
            return NONE;
        }
        const future = this.changesAfter(today);
        if (this.isActive(today)) {
            const stop = future.find((change) => !change.active) ?? null;
            return { ...NONE, state: PromotionState.Active, since: this.activeSince(today), stopsOn: stop?.day ?? null };
        }
        const join = future.find((change) => change.active) ?? null;
        const joinsWith = join?.last.release ?? null;
        const past = this.lastOnOrBefore(today);
        if (past !== null && !past.start) {
            return { ...NONE, state: PromotionState.Stopped, stoppedOn: past.day, backOn: join?.day ?? null, backWith: joinsWith };
        }
        if (join !== null) {
            return { ...NONE, state: PromotionState.Waiting, joinsOn: join.day, joinsWith };
        }
        return NONE;
    }

    private lastOnOrBefore(day: Day): TimelineEvent | null {
        let last: TimelineEvent | null = null;
        for (const event of this.events) {
            if (event.day.isAfter(day)) {
                break;
            }
            last = event;
        }
        return last;
    }

    private changesAfter(today: Day): Change[] {
        const changes: Change[] = [];
        let active = this.isActive(today);
        const later = this.events.filter((event) => event.day.isAfter(today));
        later.forEach((event, index) => {
            const next = later[index + 1];
            if (next?.day.equals(event.day) === true) {
                return;
            }
            if (event.start !== active) {
                active = event.start;
                changes.push({ day: event.day, active, last: event });
            }
        });
        return changes;
    }
}
