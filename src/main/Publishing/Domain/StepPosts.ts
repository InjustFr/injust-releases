import type { Release } from '../../Catalog/Domain/Release';
import type { Plan } from '../../Planning/Domain/Plan';
import type { PlanStep } from '../../Planning/Domain/PlanStep';
import { isPostingStep, type PostingStep } from '../../Planning/Domain/Template/PostingSteps';
import { StepKey } from '../../Planning/Domain/Template/StepKey';
import { Day } from '../../Shared/Domain/Day';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import { PostKind } from './PostKind';

const KINDS: Record<PostingStep, PostKind> = {
    [StepKey.CoverReveal]: PostKind.CoverReveal,
    [StepKey.TracklistReveal]: PostKind.TracklistMontage,
    [StepKey.SnippetPosted]: PostKind.TeaserSnippet,
    [StepKey.VideoPosted]: PostKind.Performance,
};

export interface StepPost {
    readonly release: Release;
    readonly step: PlanStep;
    readonly day: Day;
    readonly kind: PostKind;
}

const byStep = (a: StepPost, b: StepPost): number =>
    b.day.daysUntil(a.day) || a.step.position() - b.step.position() || (a.step.id() < b.step.id() ? -1 : a.step.id() > b.step.id() ? 1 : 0);

export const StepPosts = {
    kindOf(key: StepKey | null): PostKind | null {
        return isPostingStep(key) ? KINDS[key] : null;
    },

    dayOf(step: PlanStep, releaseOn: Day | null, zone: string): Day | null {
        const deadline = step.deadline(releaseOn);
        const completedAt = step.completedAt();
        if (deadline === null || step.status() !== WorkStatus.Done || completedAt === null) {
            return deadline;
        }
        const done = Day.at(completedAt, zone);
        return done.isBefore(deadline) ? done : deadline;
    },

    postsOf(release: Release, plan: Plan, zone: string): StepPost[] {
        if (plan.steps().length === 0 || release.tracks().length === 0) {
            return [];
        }
        return plan
            .steps()
            .flatMap((step) => {
                const kind = StepPosts.kindOf(step.key());
                const day = kind === null ? null : StepPosts.dayOf(step, release.releaseOn(), zone);
                return kind === null || day === null ? [] : [{ release, step, day, kind }];
            })
            .sort(byStep);
    },

    compare: byStep,
};
