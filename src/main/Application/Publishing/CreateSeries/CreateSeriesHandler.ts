import type { SeriesListView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../../Domain/Publishing/Exception/SeriesNameTaken';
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
        });
        return this.show.handle();
    }
}
