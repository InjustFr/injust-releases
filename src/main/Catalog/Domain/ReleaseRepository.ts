import type { Id } from '../../Shared/Domain/Id';
import type { Release } from './Release';
import type { Upc } from './Upc';

export interface ReleaseRepository {
    add(release: Release): void;
    save(release: Release): void;
    remove(release: Release): void;
    get(id: Id<'Release'>): Release;
    all(): Release[];
    childrenOf(parentId: Id<'Release'>): Release[];
    containing(songId: Id<'Song'>): Release[];
    byUpc(upc: Upc): Release | null;
    count(): number;
}
