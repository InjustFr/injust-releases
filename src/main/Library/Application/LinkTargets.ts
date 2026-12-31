import type { ReleaseRepository } from '../../Catalog/Domain/ReleaseRepository';
import { LinkTargetType, type LinkTarget } from '../Domain/LinkTarget';
import type { PlanRepository } from '../../Planning/Domain/PlanRepository';
import type { ShootRepository } from '../../Publishing/Domain/ShootRepository';
import type { Id } from '../../Shared/Domain/Id';
import type { SongRepository } from '../../Studio/Domain/SongRepository';

export class LinkTargets {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly shoots: ShootRepository,
    ) {}

    ensureExists(target: LinkTarget): void {
        switch (target.type) {
            case LinkTargetType.Song:
                this.songs.get(target.id as Id<'Song'>);
                return;
            case LinkTargetType.Stage:
                this.songs.getByStage(target.id as Id<'Stage'>);
                return;
            case LinkTargetType.Release:
                this.releases.get(target.id as Id<'Release'>);
                return;
            case LinkTargetType.PlanStep:
                this.plans.getByStep(target.id as Id<'PlanStep'>);
                return;
            case LinkTargetType.Shoot:
                this.shoots.get(target.id as Id<'Shoot'>);
                return;
        }
    }
}
