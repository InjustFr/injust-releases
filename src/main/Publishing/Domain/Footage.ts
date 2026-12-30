import type { Release } from '../../Catalog/Domain/Release';
import type { Plan } from '../../Planning/Domain/Plan';
import { StepKey } from '../../Planning/Domain/Template/StepKey';
import { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import { FootageSource, isShootSource, type ShootSource } from './FootageSource';
import type { PostKind } from './PostKind';
import { PostKinds } from './PostKinds';
import { FOOTAGE_EDIT_DAYS } from './PublishingConstants';

export interface SongRelease {
    readonly release: Release;
    readonly plan: Plan;
}

export type SongReleases = (songId: Id<'Song'>) => readonly SongRelease[];

export interface FootageReliance {
    readonly source: ShootSource;
    readonly from: Day;
}

const SHOOT_STEPS: Readonly<Record<ShootSource, StepKey>> = {
    [FootageSource.VideoShoot]: StepKey.VideoShoot,
    [FootageSource.PostReleaseShoot]: StepKey.PostReleaseShoot,
};

type Availability = { type: 'always' } | { type: 'done' } | { type: 'planned'; from: Day } | { type: 'none' };

export class Footage {
    constructor(
        private readonly releasesOf: SongReleases,
        private readonly today: Day,
        private readonly zone: string,
    ) {}

    available(source: FootageSource, songId: Id<'Song'>, day: Day): boolean {
        return this.availability(source, songId, day).type !== 'none';
    }

    reliesOn(kind: PostKind | null, songId: Id<'Song'>, day: Day): FootageReliance | null {
        if (kind === null) {
            return null;
        }
        let planned: FootageReliance | null = null;
        for (const source of PostKinds.sources(kind)) {
            const availability = this.availability(source, songId, day);
            if (availability.type === 'always' || availability.type === 'done') {
                return null;
            }
            if (availability.type === 'planned' && planned === null && isShootSource(source)) {
                planned = { source, from: availability.from };
            }
        }
        return planned;
    }

    private availability(source: FootageSource, songId: Id<'Song'>, day: Day): Availability {
        if (!isShootSource(source)) {
            return { type: 'always' };
        }
        const key = SHOOT_STEPS[source];
        const holders = this.releasesOf(songId).flatMap(({ release, plan }) => {
            const step = plan.steps().length === 0 ? null : plan.step(key);
            return step === null ? [] : [{ release, step }];
        });
        if (holders.length === 0) {
            return { type: 'always' };
        }
        let planned: Day | null = null;
        for (const { release, step } of holders) {
            const completedAt = step.completedAt();
            if (step.status() === WorkStatus.Done && completedAt !== null && !Day.at(completedAt, this.zone).isAfter(day)) {
                return { type: 'done' };
            }
            const deadline = step.deadline(release.releaseOn());
            if (WorkStatuses.isOpen(step.status()) && deadline !== null && !deadline.isBefore(this.today)) {
                const from = deadline.plus(FOOTAGE_EDIT_DAYS);
                if (!from.isAfter(day) && (planned === null || from.isBefore(planned))) {
                    planned = from;
                }
            }
        }
        return planned === null ? { type: 'none' } : { type: 'planned', from: planned };
    }
}
