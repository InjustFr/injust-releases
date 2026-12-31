import type { FileLinkView } from '../../../contract/views';
import type { FileLink } from '../Domain/FileLink';
import type { LibraryRootRepository } from '../Domain/LibraryRootRepository';
import { LinkTargetType } from '../Domain/LinkTarget';
import type { Id } from '../../Shared/Domain/Id';
import type { SongRepository } from '../../Studio/Domain/SongRepository';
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
