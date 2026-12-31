import type { SongsView } from '../../../../contract/views';
import type { Song } from '../../../Studio/Domain/Song';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import { SongViews } from '../SongViews';

const newestFirst = (a: Song, b: Song): number =>
    b.createdAt().epochMs() - a.createdAt().epochMs() || (a.id() < b.id() ? 1 : a.id() > b.id() ? -1 : 0);

export class ListSongsHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(): SongsView {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        return {
            today: today.toString(),
            songs: [...index.songs()]
                .sort(newestFirst)
                .map((song) => SongViews.summary(song, index.releasesOf(song.id()), today, index.neededBy(song.id(), today))),
        };
    }
}
