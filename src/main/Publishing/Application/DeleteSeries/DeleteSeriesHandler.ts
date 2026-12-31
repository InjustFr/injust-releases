import type { SeriesListView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import { SeriesFeedsRhythm } from '../../Domain/Exception/SeriesFeedsRhythm';
import { SeriesHasEpisodes } from '../../Domain/Exception/SeriesHasEpisodes';
import type { PostRepository } from '../../Domain/PostRepository';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import type { ShootRepository } from '../../Domain/ShootRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { DeleteSeries } from './DeleteSeries';

export class DeleteSeriesHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly preferences: PreferencesRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowSeriesHandler,
        private readonly clips: ClipRepository,
        private readonly shoots: ShootRepository,
    ) {}

    handle(command: DeleteSeries): SeriesListView {
        this.transaction.run(() => {
            const series = this.series.get(command.seriesId);
            if (this.preferences.get().rhythmSeriesId() === series.id()) {
                throw new SeriesFeedsRhythm();
            }
            this.shoots.removeUnused();
            const rows = this.posts.all();
            if (
                rows.some((post) => post.isHistoryOf(series.id())) ||
                this.shoots.all().some((shoot) => shoot.seriesId() === series.id()) ||
                this.clips.all().some((clip) => clip.postKey()?.seriesId() === series.id())
            ) {
                throw new SeriesHasEpisodes();
            }
            for (const post of rows.filter((row) => row.seriesId() === series.id())) {
                this.posts.remove(post.id());
            }
            this.series.delete(series.id());
        });
        return this.show.handle();
    }
}
