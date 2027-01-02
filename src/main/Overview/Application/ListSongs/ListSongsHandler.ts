import type { SongsView, SongSummaryView } from '../../../../contract/views';
import type { Song } from '../../../Studio/Domain/Song';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import { PublishingViews } from '../../../Publishing/Application/PublishingViews';
import { ResultsViews } from '../../../Stats/Application/ResultsViews';
import type { StatsReader } from '../../../Stats/Application/StatsReader';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import { SongViews } from '../SongViews';

const newestFirst = (a: Song, b: Song): number =>
    b.createdAt().epochMs() - a.createdAt().epochMs() || (a.id() < b.id() ? 1 : a.id() > b.id() ? -1 : 0);

const likedIdea = (song: SongSummaryView): boolean => song.state === 'idea' && song.take === 'like';

export class ListSongsHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
        private readonly stats: StatsReader,
    ) {}

    handle(): SongsView {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        const songs = [...index.songs()]
            .sort(newestFirst)
            .map((song) => SongViews.summary(song, index.releasesOf(song.id()), today, index.neededBy(song.id(), today)));
        const mostViewed = songs.some(likedIdea)
            ? new ResultsViews(index, today, this.stats.snapshots(), new PublishingViews(index, today)).mostViewedBySong()
            : null;
        return {
            today: today.toString(),
            songs: songs.map((song) => ({ ...song, videoViews: likedIdea(song) ? (mostViewed?.get(song.id) ?? []) : null })),
        };
    }
}
