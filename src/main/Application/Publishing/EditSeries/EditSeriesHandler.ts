import type { SeriesListView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../../Domain/Publishing/Exception/SeriesNameTaken';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { SeriesSkips } from '../SeriesViews';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { EditSeries } from './EditSeries';

export class EditSeriesHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly preferences: PreferencesRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSeriesHandler,
    ) {}

    handle(command: EditSeries): SeriesListView {
        this.transaction.run(() => {
            const now = this.today.now();
            const today = this.today.date();
            const series = this.series.get(command.seriesId);
            series.describe(command.fields, now);
            if (this.series.nameTaken(series.name(), series.id())) {
                throw new SeriesNameTaken();
            }
            const feedsRhythm = this.preferences.get().rhythmSeriesId() === series.id();
            if (!feedsRhythm && (command.everyDays !== null || command.firstOn !== null)) {
                series.reschedule(
                    {
                        everyDays: command.everyDays ?? series.everyDays(),
                        first: command.firstOn ?? series.cadence()?.first ?? today.plus(1),
                    },
                    today,
                    SeriesSkips.of(this.posts.all(), series.id()),
                    now,
                );
            }
            this.series.save(series);
        });
        return this.show.handle();
    }
}
