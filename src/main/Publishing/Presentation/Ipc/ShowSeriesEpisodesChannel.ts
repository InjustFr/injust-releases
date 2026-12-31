import type { ShowSeriesEpisodesHandler } from '../../Application/ShowSeriesEpisodes/ShowSeriesEpisodesHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const showSeriesEpisodesChannel = (handler: ShowSeriesEpisodesHandler): Channel<'show-series-episodes'> =>
    defineChannel({
        name: 'show-series-episodes',
        schema: object({ seriesId: id() }),
        run: (input) => handler.handle({ seriesId: idOf(input.seriesId) }),
    });
