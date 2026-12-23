import type { SeriesListView } from '../../../../contract/views';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import { SeriesFeedsRhythm } from '../../../Domain/Publishing/Exception/SeriesFeedsRhythm';
import { SeriesHasEpisodes } from '../../../Domain/Publishing/Exception/SeriesHasEpisodes';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { ShootRepository } from '../../../Domain/Publishing/ShootRepository';
import type { Transaction } from '../../Transaction';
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
