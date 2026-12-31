import type { SeriesChangeView } from '../../../../contract/views';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import { SeriesFeedsRhythm } from '../../Domain/Exception/SeriesFeedsRhythm';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import { SeriesState } from '../../Domain/SeriesState';
import type { Instant } from '../../../Shared/Domain/Instant';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SeriesShifts } from '../SeriesShifts';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { SetSeriesState } from './SetSeriesState';

export class SetSeriesStateHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSeriesHandler,
        private readonly shifts: SeriesShifts,
    ) {}

    handle(command: SetSeriesState): SeriesChangeView {
        const now = this.today.now();
        const days = this.transaction.run(() =>
            this.shifts.around(command.seriesId, command.days, now, () => {
                this.change(command, now);
            }),
        );
        return { ...this.show.handle(), days };
    }

    private change(command: SetSeriesState, now: Instant): void {
        const series = this.series.get(command.seriesId);
        if (this.preferences.get().rhythmSeriesId() === series.id()) {
            if (command.state !== SeriesState.Active) {
                throw new SeriesFeedsRhythm();
            }
            return;
        }
        const cadence = command.firstOn === null ? null : { first: command.firstOn, everyDays: command.everyDays ?? series.everyDays() };
        series.changeState(command.state, this.today.date(), now, cadence);
        this.series.save(series);
    }
}
