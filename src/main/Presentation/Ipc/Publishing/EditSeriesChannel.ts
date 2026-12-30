import * as v from 'valibot';
import type { EditSeriesHandler } from '../../../Application/Publishing/EditSeries/EditSeriesHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';
import { SERIES_FIELDS, seriesEvery } from './CreateSeriesChannel';

export const editSeriesChannel = (handler: EditSeriesHandler): Channel<'edit-series'> =>
    defineChannel({
        name: 'edit-series',
        schema: object({ seriesId: id(), ...SERIES_FIELDS, everyDays: v.optional(seriesEvery()), firstOn: v.optional(day()) }),
        run: (input) =>
            handler.handle({
                seriesId: idOf(input.seriesId),
                fields: {
                    name: input.name,
                    premise: input.premise,
                    rules: input.rules,
                    videos: input.videos,
                    videosPerShoot: input.videosPerShoot,
                },
                everyDays: input.everyDays ?? null,
                firstOn: input.firstOn === undefined ? null : DayParameter.of(input.firstOn),
            }),
    });
