import type { ShowStatsHandler } from '../../Application/ShowStats/ShowStatsHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showStatsChannel = (handler: ShowStatsHandler): Channel<'show-stats'> =>
    defineChannel({ name: 'show-stats', schema: empty(), run: () => handler.handle() });
