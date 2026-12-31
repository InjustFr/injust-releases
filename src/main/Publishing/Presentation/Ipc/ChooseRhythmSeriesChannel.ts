import * as v from 'valibot';
import type { ChooseRhythmSeriesHandler } from '../../Application/ChooseRhythmSeries/ChooseRhythmSeriesHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseRhythmSeriesChannel = (handler: ChooseRhythmSeriesHandler): Channel<'choose-rhythm-series'> =>
    defineChannel({
        name: 'choose-rhythm-series',
        schema: object({ seriesId: v.nullable(id()) }),
        run: (input) => handler.handle({ seriesId: input.seriesId === null ? null : idOf(input.seriesId) }),
    });
