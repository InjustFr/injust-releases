import type { FileLinkView } from '../../../contract/views';
import type { FileLink } from '../Domain/FileLink';
import type { LibraryRootRepository } from '../Domain/LibraryRootRepository';
import { LinkTargetType } from '../Domain/LinkTarget';
import type { Id } from '../../Shared/Domain/Id';
import { FileLinkViews } from './FileLinkViews';
import type { FinalMasters } from './FinalMasters';
import { LinkReader, type LinkReading } from './LinkReader';

export class FileLinkPresenter {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly finalMasters: FinalMasters,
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
        return target.type === LinkTargetType.Song ? this.finalMasters.of(target.id as Id<'Song'>) : null;
    }
}
