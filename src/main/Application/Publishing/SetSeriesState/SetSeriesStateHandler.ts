import type { SeriesListView } from '../../../../contract/views';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import { SeriesFeedsRhythm } from '../../../Domain/Publishing/Exception/SeriesFeedsRhythm';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import { SeriesState } from '../../../Domain/Publishing/SeriesState';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { SeriesSkips } from '../SeriesViews';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { SetSeriesState } from './SetSeriesState';

export class SetSeriesStateHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly preferences: PreferencesRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSeriesHandler,
    ) {}

    handle(command: SetSeriesState): SeriesListView {
        this.transaction.run(() => {
            const series = this.series.get(command.seriesId);
            if (this.preferences.get().rhythmSeriesId() === series.id()) {
                if (command.state !== SeriesState.Active) {
                    throw new SeriesFeedsRhythm();
                }
                return;
            }
            const cadence =
                command.firstOn === null ? null : { first: command.firstOn, everyDays: command.everyDays ?? series.everyDays() };
            series.changeState(command.state, this.today.date(), SeriesSkips.of(this.posts.all(), series.id()), this.today.now(), cadence);
            this.series.save(series);
        });
        return this.show.handle();
    }
}
