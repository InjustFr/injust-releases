import type { PublishingView } from '../../../../contract/views';
import { SeriesEnded } from '../../../Domain/Publishing/Exception/SeriesEnded';
import { SeriesNotReplaceable } from '../../../Domain/Publishing/Exception/SeriesNotReplaceable';
import { PlanFacts } from '../../../Domain/Publishing/PlanFacts';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { SeriesState } from '../../../Domain/Publishing/SeriesState';
import type { ShootRepository } from '../../../Domain/Publishing/ShootRepository';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRows } from '../PostRows';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { ReplacePostSeries } from './ReplacePostSeries';

export class ReplacePostSeriesHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly shoots: ShootRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: ReplacePostSeries): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const series = index.oneSeries(command.seriesId);
            if (series.state() === SeriesState.Ended) {
                throw new SeriesEnded();
            }
            if (typeof command.songId === 'string') {
                index.song(command.songId);
            }
            const plan = index.publishing(today);
            const { record, planned } = PostRows.resolve(command.key, plan, this.posts);
            if (record?.isOpen() !== true || planned?.step !== null || planned.clipIds.length > 0 || record.seriesId() === series.id()) {
                throw new SeriesNotReplaceable();
            }
            const songId =
                command.songId === undefined
                    ? plan.rotationSong(PlanFacts.of(index.planInput(today)).rotation(), command.key, record.day())
                    : command.songId;
            const video = {
                songId,
                kind: (series.videoOn(record.day()) ?? series.videos()[0])?.kind ?? null,
                title: null,
                notes: null,
                seriesId: series.id(),
            };
            this.posts.save(record.edited(video, now));
            this.shoots.removeUnused();
        });
        return this.show.handle();
    }
}
