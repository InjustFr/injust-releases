import * as v from 'valibot';
import type { CreateSeriesHandler } from '../../Application/CreateSeries/CreateSeriesHandler';
import { SHOOT_BATCH_MAX, SHOOT_BATCH_MIN } from '../../../Preferences/Domain/PublishingSettings';
import { POST_KINDS } from '../../Domain/PostKind';
import { SERIES_EVERY_MAX, SERIES_EVERY_MIN, SERIES_NAME_MAX, SERIES_PREMISE_MAX, SERIES_RULES_MAX } from '../../Domain/SeriesConstants';
import { SERIES_STATES } from '../../Domain/SeriesState';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, int, object, text, title } from '../../../Shared/Presentation/Ipc/Payload';

export const SERIES_FIELDS = {
    name: title(SERIES_NAME_MAX),
    premise: v.nullable(text(SERIES_PREMISE_MAX)),
    rules: v.nullable(text(SERIES_RULES_MAX)),
    videos: v.pipe(
        v.array(object({ day: int(1, SERIES_EVERY_MAX * 2), kind: v.nullable(choice(POST_KINDS)) })),
        v.maxLength(SERIES_EVERY_MAX),
    ),
    videosPerShoot: int(SHOOT_BATCH_MIN, SHOOT_BATCH_MAX),
};

export const seriesEvery = (): ReturnType<typeof int> => int(SERIES_EVERY_MIN, SERIES_EVERY_MAX);

export const createSeriesChannel = (handler: CreateSeriesHandler): Channel<'create-series'> =>
    defineChannel({
        name: 'create-series',
        schema: object({
            ...SERIES_FIELDS,
            everyDays: seriesEvery(),
            firstOn: v.optional(day()),
            state: choice(SERIES_STATES),
        }),
        run: (input) =>
            handler.handle({
                fields: {
                    name: input.name,
                    premise: input.premise,
                    rules: input.rules,
                    videos: input.videos,
                    videosPerShoot: input.videosPerShoot,
                },
                everyDays: input.everyDays,
                firstOn: input.firstOn === undefined ? null : DayParameter.of(input.firstOn),
                state: input.state,
            }),
    });
