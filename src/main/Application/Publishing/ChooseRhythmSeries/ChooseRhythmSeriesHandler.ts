import type { SeriesListView } from '../../../../contract/views';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { SeriesSkips } from '../SeriesViews';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { ChooseRhythmSeries } from './ChooseRhythmSeries';

export class ChooseRhythmSeriesHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly preferences: PreferencesRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSeriesHandler,
    ) {}

    handle(command: ChooseRhythmSeries): SeriesListView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            const previous = preferences.rhythmSeriesId();
            if (previous === command.seriesId) {
                return;
            }
            const now = this.today.now();
            const today = this.today.date();
            const chosen = command.seriesId === null ? null : this.series.get(command.seriesId);
            if (previous !== null) {
                const losing = this.series.get(previous);
                losing.loseRhythm(today, now);
                this.series.save(losing);
            }
            if (chosen !== null) {
                chosen.feedFromRhythm(today, SeriesSkips.of(this.posts.all(), chosen.id()), now);
                this.series.save(chosen);
            }
            preferences.feedRhythm(chosen?.id() ?? null);
            this.preferences.save(preferences);
        });
        return this.show.handle();
    }
}
