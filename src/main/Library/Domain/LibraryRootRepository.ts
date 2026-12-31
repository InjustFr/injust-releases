import type { Id } from '../../Shared/Domain/Id';
import type { LibraryRoot } from './LibraryRoot';

export interface LibraryRootRepository {
    add(root: LibraryRoot): void;
    save(root: LibraryRoot): void;
    remove(root: LibraryRoot): void;
    get(id: Id<'LibraryRoot'>): LibraryRoot;
    all(): LibraryRoot[];
}
