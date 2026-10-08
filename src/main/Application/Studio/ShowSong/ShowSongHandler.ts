import type { SongDetailView } from '../../../../contract/views';
import type { Id } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import { SongViews } from '../SongViews';

export class ShowSongHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(id: Id<'Song'>): SongDetailView {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        const song = index.song(id);
        return SongViews.detail(song, index.releasesOf(id), today, index.neededBy(id, today));
    }
}
