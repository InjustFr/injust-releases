import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseType } from '../../Catalog/Domain/ReleaseType';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { Plan } from './Plan';
import type { PlanStep } from './PlanStep';
import { isShootKey, SHOOT_KEYS } from './Template/ShootKeys';
import { StepKey } from './Template/StepKey';

export const SHARED_SHOOT_DAYS = 3;

export interface PlannedRelease {
    readonly release: Release;
    readonly plan: Plan;
}

export interface SharedShoot {
    readonly release: Release;
    readonly step: PlanStep;
    readonly deadline: Day;
    readonly daysApart: number;
    readonly done: boolean;
}

export interface ShootNote {
    readonly sharedWith: readonly SharedShoot[];
    readonly toFilm: readonly Id<'Song'>[] | null;
}

export type PlannedReleasesOfSong = (songId: Id<'Song'>) => readonly PlannedRelease[];

function sharedWith(deadline: Day, subject: PlannedRelease, family: readonly PlannedRelease[]): SharedShoot[] {
    return family
        .filter((member) => member.release.id() !== subject.release.id())
        .flatMap((member) =>
            SHOOT_KEYS.flatMap((key) => {
                const step = member.plan.step(key);
                const day = step === null ? null : member.plan.deadlineOf(step, member.release.releaseOn());
                if (step === null || day === null || step.status() === WorkStatus.Skipped) {
                    return [];
                }
                const daysApart = Math.abs(deadline.daysUntil(day));
                return daysApart > SHARED_SHOOT_DAYS
                    ? []
                    : [{ release: member.release, step, deadline: day, daysApart, done: step.status() === WorkStatus.Done }];
            }),
        )
        .sort((a, b) => a.daysApart - b.daysApart);
}

function toFilm(step: PlanStep, subject: PlannedRelease, releasesOf: PlannedReleasesOfSong): Id<'Song'>[] | null {
    const songs = subject.release.songIds();
    if (step.key() !== StepKey.VideoShoot || subject.release.type() === ReleaseType.Single || songs.length === 0) {
        return null;
    }
    return songs.filter(
        (songId) => !releasesOf(songId).some((planned) => planned.plan.step(StepKey.VideoShoot)?.status() === WorkStatus.Done),
    );
}

export const ShootNotes = {
    of(step: PlanStep, subject: PlannedRelease, family: readonly PlannedRelease[], releasesOf: PlannedReleasesOfSong): ShootNote | null {
        if (!isShootKey(step.key()) || !step.isOpen()) {
            return null;
        }
        const deadline = subject.plan.deadlineOf(step, subject.release.releaseOn());
        return {
            sharedWith: deadline === null ? [] : sharedWith(deadline, subject, family),
            toFilm: toFilm(step, subject, releasesOf),
        };
    },
};
