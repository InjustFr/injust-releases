import type { CatalogReader } from '../../../Application/CatalogReader';
import type { CatalogSnapshot } from '../../../Application/CatalogSnapshot';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';

export class SqliteCatalogReader implements CatalogReader {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly plans: PlanRepository,
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
    ) {}

    snapshot(): CatalogSnapshot {
        return {
            releases: this.releases.all(),
            songs: this.songs.all(),
            plans: this.plans.all(),
            links: this.links.all(),
            roots: this.roots.all(),
        };
    }
}
