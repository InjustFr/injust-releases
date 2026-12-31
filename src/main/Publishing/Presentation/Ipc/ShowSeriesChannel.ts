import type { ShowSeriesHandler } from '../../Application/ShowSeries/ShowSeriesHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showSeriesChannel = (handler: ShowSeriesHandler): Channel<'show-series'> =>
    defineChannel({ name: 'show-series', schema: empty(), run: () => handler.handle() });
