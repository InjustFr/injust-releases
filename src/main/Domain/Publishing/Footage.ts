import type { Release } from '../Catalog/Release';
import type { Plan } from '../Planning/Plan';
import { StepKey } from '../Planning/Template/StepKey';
import { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import { WorkStatus, WorkStatuses } from '../Shared/WorkStatus';
import { FootageSource, isShootSource, type ShootSource } from './FootageSource';
import { FootageStock } from './FootageStock';
import { PostKind } from './PostKind';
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
        readonly stock: FootageStock = FootageStock.empty(),
    ) {}

    available(source: FootageSource, songId: Id<'Song'>, day: Day): boolean {
        return this.availability(source, songId, day).type !== 'none';
    }

    kindAvailable(kind: PostKind, songId: Id<'Song'>, day: Day): boolean {
        if (this.stock.governs(songId, kind, day)) {
            if (this.stock.left(songId, kind, day) <= 0 && !this.shootWithoutClips(kind, songId, day)) {
                return false;
            }
        } else if (!PostKinds.sources(kind).some((source) => this.available(source, songId, day))) {
            return false;
        }
        return kind !== PostKind.PresavePush || this.presaveOpen(songId, day);
    }

    reliesOn(kind: PostKind, songId: Id<'Song'>, day: Day): FootageReliance | null {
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

    private shootWithoutClips(kind: PostKind, songId: Id<'Song'>, day: Day): boolean {
        return PostKinds.sources(kind).some((source) => {
            if (!isShootSource(source)) {
                return false;
            }
            const key = SHOOT_STEPS[source];
            return this.releasesOf(songId).some(({ release, plan }) => {
                const step = plan.steps().length === 0 ? null : plan.step(key);
                if (step === null || this.stock.hasClipFrom(songId, source, release.id())) {
                    return false;
                }
                const completedAt = step.completedAt();
                if (step.status() === WorkStatus.Done && completedAt !== null && !Day.at(completedAt, this.zone).isAfter(day)) {
                    return true;
                }
                const deadline = step.deadline(release.releaseOn());
                return (
                    WorkStatuses.isOpen(step.status()) &&
                    deadline !== null &&
                    !deadline.isBefore(this.today) &&
                    !deadline.plus(FOOTAGE_EDIT_DAYS).isAfter(day)
                );
            });
        });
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

    private presaveOpen(songId: Id<'Song'>, day: Day): boolean {
        return this.releasesOf(songId).some(({ release, plan }) => {
            const releaseOn = release.releaseOn();
            const step = plan.step(StepKey.PresaveLive);
            if (releaseOn === null || !releaseOn.isAfter(day) || step === null) {
                return false;
            }
            const deadline = step.deadline(releaseOn);
            return step.status() === WorkStatus.Done || (WorkStatuses.isOpen(step.status()) && deadline !== null && !deadline.isAfter(day));
        });
    }
}
