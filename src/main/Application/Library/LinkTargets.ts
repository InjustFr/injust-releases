import type { ReleaseRepository } from '../../Domain/Catalog/ReleaseRepository';
import { LinkTargetType, type LinkTarget } from '../../Domain/Library/LinkTarget';
import type { PlanRepository } from '../../Domain/Planning/PlanRepository';
import type { ShootRepository } from '../../Domain/Publishing/ShootRepository';
import type { Id } from '../../Domain/Shared/Id';
import type { SongRepository } from '../../Domain/Studio/SongRepository';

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
