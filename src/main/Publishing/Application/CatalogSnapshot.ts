import type { Release } from '../../Catalog/Domain/Release';
import type { Contributor } from '../../Credits/Domain/Contributor';
import type { SongCredits } from '../../Credits/Domain/SongCredits';
import type { FileLink } from '../../Library/Domain/FileLink';
import type { LibraryRoot } from '../../Library/Domain/LibraryRoot';
import type { Plan } from '../../Planning/Domain/Plan';
import type { ArtistIdentity } from '../../Preferences/Domain/ArtistIdentity';
import type { PublishingSettings } from '../../Preferences/Domain/PublishingSettings';
import type { Clip } from '../Domain/Clip';
import type { Post } from '../Domain/Post';
import type { Series } from '../Domain/Series';
import type { Shoot } from '../Domain/Shoot';
import type { SongPromotion } from '../Domain/SongPromotion';
import type { Id } from '../../Shared/Domain/Id';
import type { Song } from '../../Studio/Domain/Song';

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
