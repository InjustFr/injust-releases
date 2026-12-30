import type { SeriesListView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../../Domain/Publishing/Exception/SeriesNameTaken';
import { Post } from '../../../Domain/Publishing/Post';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { Series } from '../../../Domain/Publishing/Series';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import { newId } from '../../../Domain/Shared/Id';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { CreateSeries } from './CreateSeries';

export class CreateSeriesHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSeriesHandler,
    ) {}

    handle(command: CreateSeries): SeriesListView {
        this.transaction.run(() => {
            const series = Series.create(
                newId<'Series'>(),
                command.fields,
                { first: command.firstOn, everyDays: command.everyDays },
                command.state,
                this.today.date(),
                this.today.now(),
            );
            if (this.series.nameTaken(series.name(), null)) {
                throw new SeriesNameTaken();
            }
            this.series.add(series);
            this.givePast(series);
        });
        return this.show.handle();
    }

    private givePast(series: Series): void {
        const cadence = series.cadence();
        const today = this.today.date();
        if (cadence === null) {
            return;
        }
        for (const video of series.videos()) {
            const day = cadence.first.plus(video.day - 1);
            if (day.isBefore(today)) {
                const fill = { day, songId: null, kind: video.kind, seriesId: series.id(), episodeFrom: cadence.first };
                this.posts.add(Post.filled(newId<'Post'>(), PostKey.episode(series.id(), day), fill, this.today.now()));
            }
        }
    }
}
