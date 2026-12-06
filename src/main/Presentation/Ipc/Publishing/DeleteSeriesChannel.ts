import type { DeleteSeriesHandler } from '../../../Application/Publishing/DeleteSeries/DeleteSeriesHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const deleteSeriesChannel = (handler: DeleteSeriesHandler): Channel<'delete-series'> =>
    defineChannel({
        name: 'delete-series',
        schema: object({ seriesId: id() }),
        run: (input) => handler.handle({ seriesId: idOf(input.seriesId) }),
    });
