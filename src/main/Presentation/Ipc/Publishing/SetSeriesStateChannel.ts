import * as v from 'valibot';
import type { SetSeriesStateHandler } from '../../../Application/Publishing/SetSeriesState/SetSeriesStateHandler';
import { SERIES_STATES } from '../../../Domain/Publishing/SeriesState';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { choice, day, id, object } from '../Payload';
import { seriesEvery } from './CreateSeriesChannel';

export const setSeriesStateChannel = (handler: SetSeriesStateHandler): Channel<'set-series-state'> =>
    defineChannel({
        name: 'set-series-state',
        schema: object({ seriesId: id(), state: choice(SERIES_STATES), firstOn: v.optional(day()), everyDays: v.optional(seriesEvery()) }),
        run: (input) =>
            handler.handle({
                seriesId: idOf(input.seriesId),
                state: input.state,
                firstOn: input.firstOn === undefined ? null : DayParameter.of(input.firstOn),
                everyDays: input.everyDays ?? null,
            }),
    });
