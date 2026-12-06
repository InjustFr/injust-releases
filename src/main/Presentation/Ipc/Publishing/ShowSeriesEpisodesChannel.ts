import type { ShowSeriesEpisodesHandler } from '../../../Application/Publishing/ShowSeriesEpisodes/ShowSeriesEpisodesHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const showSeriesEpisodesChannel = (handler: ShowSeriesEpisodesHandler): Channel<'show-series-episodes'> =>
    defineChannel({
        name: 'show-series-episodes',
        schema: object({ seriesId: id() }),
        run: (input) => handler.handle({ seriesId: idOf(input.seriesId) }),
    });
