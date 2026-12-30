import type { Release } from '../Domain/Catalog/Release';
import type { Contributor } from '../Domain/Credits/Contributor';
import type { SongCredits } from '../Domain/Credits/SongCredits';
import type { FileLink } from '../Domain/Library/FileLink';
import type { LibraryRoot } from '../Domain/Library/LibraryRoot';
import type { Plan } from '../Domain/Planning/Plan';
import type { ArtistIdentity } from '../Domain/Preferences/ArtistIdentity';
import type { PublishingSettings } from '../Domain/Preferences/PublishingSettings';
import type { Clip } from '../Domain/Publishing/Clip';
import type { Post } from '../Domain/Publishing/Post';
import type { Series } from '../Domain/Publishing/Series';
import type { Shoot } from '../Domain/Publishing/Shoot';
import type { SongPromotion } from '../Domain/Publishing/SongPromotion';
import type { Id } from '../Domain/Shared/Id';
import type { Song } from '../Domain/Studio/Song';

export interface CatalogSnapshot {
    readonly releases: readonly Release[];
    readonly songs: readonly Song[];
    readonly plans: readonly Plan[];
    readonly links: readonly FileLink[];
    readonly roots: readonly LibraryRoot[];
    readonly posts: readonly Post[];
    readonly matched: ReadonlySet<string>;
    readonly shoots: readonly Shoot[];
    readonly promotions: readonly SongPromotion[];
    readonly clips: readonly Clip[];
    readonly publishing: PublishingSettings;
    readonly zone: string;
    readonly contributors: readonly Contributor[];
    readonly credits: readonly SongCredits[];
    readonly artist: ArtistIdentity;
    readonly series: readonly Series[];
    readonly rhythmSeriesId: Id<'Series'> | null;
}
