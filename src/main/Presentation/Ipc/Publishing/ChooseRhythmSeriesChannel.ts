import * as v from 'valibot';
import type { ChooseRhythmSeriesHandler } from '../../../Application/Publishing/ChooseRhythmSeries/ChooseRhythmSeriesHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const chooseRhythmSeriesChannel = (handler: ChooseRhythmSeriesHandler): Channel<'choose-rhythm-series'> =>
    defineChannel({
        name: 'choose-rhythm-series',
        schema: object({ seriesId: v.nullable(id()) }),
        run: (input) => handler.handle({ seriesId: input.seriesId === null ? null : idOf(input.seriesId) }),
    });
