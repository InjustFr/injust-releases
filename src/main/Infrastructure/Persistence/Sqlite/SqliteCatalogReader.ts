import type { CatalogReader } from '../../../Application/CatalogReader';
import type { Clock } from '../../../Application/Clock';
import type { CatalogSnapshot } from '../../../Application/CatalogSnapshot';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { ContributorRepository } from '../../../Domain/Credits/ContributorRepository';
import type { SongCreditsRepository } from '../../../Domain/Credits/SongCreditsRepository';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { ShootRepository } from '../../../Domain/Publishing/ShootRepository';
import type { SongPromotionRepository } from '../../../Domain/Publishing/SongPromotionRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';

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
