import type { CatalogReader } from '../../../Application/CatalogReader';
import type { Clock } from '../../../../Shared/Application/Clock';
import type { CatalogSnapshot } from '../../../Application/CatalogSnapshot';
import type { ReleaseRepository } from '../../../../Catalog/Domain/ReleaseRepository';
import type { ContributorRepository } from '../../../../Credits/Domain/ContributorRepository';
import type { SongCreditsRepository } from '../../../../Credits/Domain/SongCreditsRepository';
import type { FileLinkRepository } from '../../../../Library/Domain/FileLinkRepository';
import type { LibraryRootRepository } from '../../../../Library/Domain/LibraryRootRepository';
import type { PlanRepository } from '../../../../Planning/Domain/PlanRepository';
import type { PreferencesRepository } from '../../../../Preferences/Domain/PreferencesRepository';
import type { ClipRepository } from '../../../Domain/ClipRepository';
import type { PostRepository } from '../../../Domain/PostRepository';
import type { ShootRepository } from '../../../Domain/ShootRepository';
import type { SongPromotionRepository } from '../../../Domain/SongPromotionRepository';
import type { SeriesRepository } from '../../../Domain/SeriesRepository';
import type { SongRepository } from '../../../../Studio/Domain/SongRepository';

export class SqliteCatalogReader implements CatalogReader {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly plans: PlanRepository,
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
        private readonly posts: PostRepository,
        private readonly promotions: SongPromotionRepository,
        private readonly preferences: PreferencesRepository,
        private readonly clock: Clock,
        private readonly contributors: ContributorRepository,
        private readonly credits: SongCreditsRepository,
        private readonly clips: ClipRepository,
        private readonly shoots: ShootRepository,
        private readonly series: SeriesRepository,
    ) {}

    snapshot(): CatalogSnapshot {
        const preferences = this.preferences.get();
        return {
            releases: this.releases.all(),
            songs: this.songs.all(),
            plans: this.plans.all(),
            links: this.links.all(),
            roots: this.roots.all(),
            posts: this.posts.all(),
            matched: this.posts.matchedKeys(),
            shoots: this.shoots.all(),
            promotions: this.promotions.all(),
            publishing: preferences.publishing(),
            clips: this.clips.all(),
            zone: this.clock.zone(),
            contributors: this.contributors.all(),
            credits: this.credits.all(),
            artist: preferences.artist(),
            series: this.series.all(),
            rhythmSeriesId: preferences.rhythmSeriesId(),
        };
    }
}
