import type { Release } from '../Domain/Catalog/Release';
import type { Plan } from '../Domain/Planning/Plan';
import type { Song } from '../Domain/Studio/Song';

export interface CatalogSnapshot {
    readonly releases: readonly Release[];
    readonly songs: readonly Song[];
    readonly plans: readonly Plan[];
}
