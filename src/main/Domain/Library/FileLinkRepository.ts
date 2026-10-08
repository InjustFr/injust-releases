import type { Id } from '../Shared/Id';
import type { FileLink } from './FileLink';
import type { LinkLocation } from './LinkLocation';
import type { LinkTarget } from './LinkTarget';

export interface FileLinkRepository {
    add(link: FileLink): void;
    save(link: FileLink): void;
    remove(link: FileLink): void;
    get(id: Id<'FileLink'>): FileLink;
    ofTarget(target: LinkTarget): FileLink[];
    ofSong(songId: Id<'Song'>): FileLink[];
    underRoot(rootId: Id<'LibraryRoot'>): FileLink[];
    withoutRoot(): FileLink[];
    atLocation(location: LinkLocation): FileLink[];
    all(): FileLink[];
}
