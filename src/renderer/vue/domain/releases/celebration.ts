import type { DayString, PlanStepView, ReleaseDetailView } from '../../../../contract/views';
import { daysBetween } from '../dates/days';
import { nextOpenStep } from '../plan/weeks';
import { minutesOf } from './durations';

export type CelebrationSummary = { kind: 'timed'; n: number; minutes: number } | { kind: 'count'; n: number };

export interface CelebrationCopy {
    later: boolean;
    day: DayString;
    summary: CelebrationSummary | null;
    next: { step: PlanStepView; day: DayString } | null;
}

type CelebratedRelease = Pick<ReleaseDetailView, 'type' | 'tracks' | 'durationSeconds' | 'durationsKnown' | 'releaseOn' | 'plan'>;

function summaryOf(release: CelebratedRelease): CelebrationSummary | null {
    const n = release.tracks.length;
    if (release.type === 'single' || n === 0) {
        return null;
    }
    return release.durationsKnown && release.durationSeconds !== null
        ? { kind: 'timed', n, minutes: minutesOf(release.durationSeconds) }
        : { kind: 'count', n };
}

export function celebrationCopy(release: CelebratedRelease, today: DayString): CelebrationCopy | null {
    const day = release.releaseOn;
    if (day === null) {
        return null;
    }
    const step = nextOpenStep(
        release.plan.steps.filter((candidate) => candidate.deadline !== null),
        today,
    );
    return {
        later: daysBetween(day, today) > 0,
        day,
        summary: summaryOf(release),
        next: step?.deadline == null ? null : { step, day: step.deadline },
    };
}
