import type { Id } from '../../Shared/Domain/Id';
import type { FileLink } from './FileLink';
import type { LinkTarget } from './LinkTarget';

export interface FileLinkRepository {
    add(link: FileLink): void;
    save(link: FileLink): void;
    remove(link: FileLink): void;
    get(id: Id<'FileLink'>): FileLink;
    ofTarget(target: LinkTarget): FileLink[];
    underRoot(rootId: Id<'LibraryRoot'>): FileLink[];
    withoutRoot(): FileLink[];
    all(): FileLink[];
}
