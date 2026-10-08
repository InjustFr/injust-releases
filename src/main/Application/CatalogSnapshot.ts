import type { Release } from '../Domain/Catalog/Release';
import type { FileLink } from '../Domain/Library/FileLink';
import type { LibraryRoot } from '../Domain/Library/LibraryRoot';
import type { Plan } from '../Domain/Planning/Plan';
import type { Song } from '../Domain/Studio/Song';

export interface CatalogSnapshot {
    readonly releases: readonly Release[];
    readonly songs: readonly Song[];
    readonly plans: readonly Plan[];
    readonly links: readonly FileLink[];
    readonly roots: readonly LibraryRoot[];
}
