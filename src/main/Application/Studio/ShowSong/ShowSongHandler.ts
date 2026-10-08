import type { SongDetailView } from '../../../../contract/views';
import type { Id } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { LinkReader } from '../../Library/LinkReader';
import type { Today } from '../../Today';
import { SongViews } from '../SongViews';

export class ShowSongHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly today: Today,
    ) {}

    async handle(id: Id<'Song'>): Promise<SongDetailView> {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        const song = index.song(id);
        const links = index.songLinks(song);
        const readings = await this.links.read(links, index.rootMap());
        return SongViews.detail(song, index.releasesOf(id), today, index.neededBy(id, today), {
            links,
            readings,
            home: this.links.home,
        });
    }
}
