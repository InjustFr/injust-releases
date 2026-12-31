import type { SongDetailView } from '../../../../contract/views';
import type { Id } from '../../../Shared/Domain/Id';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import { PublishingViews } from '../../../Publishing/Application/PublishingViews';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { LinkReader } from '../../../Library/Application/LinkReader';
import { ResultsViews } from '../../../Stats/Application/ResultsViews';
import type { StatsReader } from '../../../Stats/Application/StatsReader';
import type { Today } from '../../../Shared/Application/Today';
import { SongReleaseInfoViews } from '../SongReleaseInfoViews';
import { SongViews } from '../SongViews';

export class ShowSongHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly today: Today,
        private readonly stats: StatsReader,
    ) {}

    async handle(id: Id<'Song'>): Promise<SongDetailView> {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        const song = index.song(id);
        const links = index.songLinks(song);
        const readings = await this.links.read(links, index.rootMap());
        const publishing = new PublishingViews(index, today);
        const results = new ResultsViews(index, today, this.stats.snapshots(), publishing).song(id);
        const promotion = {
            promotion: publishing.song(song),
            posts: publishing.songPosts(id),
            results,
            footage: publishing.footage.songCounts(id),
        };
        return SongViews.detail(
            song,
            index.releasesOf(id),
            today,
            index.neededBy(id, today),
            promotion,
            SongReleaseInfoViews.of(song, index),
            {
                links,
                readings,
                home: this.links.home,
            },
        );
    }
}
