import type { SeriesListView } from '../../../../contract/views';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { ChooseRhythmSeries } from './ChooseRhythmSeries';

export class ChooseRhythmSeriesHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly preferences: PreferencesRepository,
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
            const chosen = command.seriesId === null ? null : this.series.get(command.seriesId);
            if (previous !== null) {
                const losing = this.series.get(previous);
                losing.loseRhythm(now);
                this.series.save(losing);
            }
            if (chosen !== null) {
                chosen.feedFromRhythm(now);
                this.series.save(chosen);
            }
            preferences.feedRhythm(chosen?.id() ?? null);
            this.preferences.save(preferences);
        });
        return this.show.handle();
    }
}
