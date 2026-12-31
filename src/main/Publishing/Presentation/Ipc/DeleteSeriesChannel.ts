import type { DeleteSeriesHandler } from '../../Application/DeleteSeries/DeleteSeriesHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const deleteSeriesChannel = (handler: DeleteSeriesHandler): Channel<'delete-series'> =>
    defineChannel({
        name: 'delete-series',
        schema: object({ seriesId: id() }),
        run: (input) => handler.handle({ seriesId: idOf(input.seriesId) }),
    });
