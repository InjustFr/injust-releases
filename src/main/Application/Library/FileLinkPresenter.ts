import type { FileLinkView } from '../../../contract/views';
import type { FileLink } from '../../Domain/Library/FileLink';
import type { LibraryRootRepository } from '../../Domain/Library/LibraryRootRepository';
import { LinkTargetType } from '../../Domain/Library/LinkTarget';
import type { Id } from '../../Domain/Shared/Id';
import type { SongRepository } from '../../Domain/Studio/SongRepository';
import { FileLinkViews } from './FileLinkViews';
import { LinkReader, type LinkReading } from './LinkReader';

export class FileLinkPresenter {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly songs: SongRepository,
        private readonly reader: LinkReader,
    ) {}

    get home(): string {
        return this.reader.home;
    }

    read(link: FileLink): Promise<LinkReading> {
        return this.reader.readOne(link, LinkReader.rootsById(this.roots.all()));
    }

    async view(link: FileLink): Promise<FileLinkView> {
        return FileLinkViews.view(await this.read(link), this.reader.home, this.finalOf(link));
    }

    private finalOf(link: FileLink): string | null {
        const target = link.target();
        return target.type === LinkTargetType.Song ? this.songs.get(target.id as Id<'Song'>).finalMasterLinkId() : null;
    }
}
