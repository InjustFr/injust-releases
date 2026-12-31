import * as v from 'valibot';
import type { SetSeriesStateHandler } from '../../Application/SetSeriesState/SetSeriesStateHandler';
import { SERIES_STATES } from '../../Domain/SeriesState';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, id, object } from '../../../Shared/Presentation/Ipc/Payload';
import { seriesDays, seriesDaysOf } from './SeriesDays';
import { seriesEvery } from './CreateSeriesChannel';

export const setSeriesStateChannel = (handler: SetSeriesStateHandler): Channel<'set-series-state'> =>
    defineChannel({
        name: 'set-series-state',
        schema: object({
            seriesId: id(),
            state: choice(SERIES_STATES),
            firstOn: v.optional(day()),
            everyDays: v.optional(seriesEvery()),
            days: v.optional(seriesDays()),
        }),
        run: (input) =>
            handler.handle({
                seriesId: idOf(input.seriesId),
                state: input.state,
                firstOn: input.firstOn === undefined ? null : DayParameter.of(input.firstOn),
                everyDays: input.everyDays ?? null,
                ...seriesDaysOf(input.days),
            }),
    });
