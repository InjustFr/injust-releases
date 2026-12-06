import type { ShowSeriesHandler } from '../../../Application/Publishing/ShowSeries/ShowSeriesHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showSeriesChannel = (handler: ShowSeriesHandler): Channel<'show-series'> =>
    defineChannel({ name: 'show-series', schema: empty(), run: () => handler.handle() });
