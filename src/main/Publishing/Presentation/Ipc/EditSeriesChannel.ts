import * as v from 'valibot';
import type { EditSeriesHandler } from '../../Application/EditSeries/EditSeriesHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';
import { seriesDays, seriesDaysOf } from './SeriesDays';
import { SERIES_FIELDS, seriesEvery } from './CreateSeriesChannel';

export const editSeriesChannel = (handler: EditSeriesHandler): Channel<'edit-series'> =>
    defineChannel({
        name: 'edit-series',
        schema: object({
            seriesId: id(),
            ...SERIES_FIELDS,
            everyDays: v.optional(seriesEvery()),
            firstOn: v.optional(day()),
            days: v.optional(seriesDays()),
        }),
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
                ...seriesDaysOf(input.days),
            }),
    });
