import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object } from '../../../Shared/Presentation/Ipc/Payload';
import type { DisconnectStatsHandler } from '../../Application/DisconnectStats/DisconnectStatsHandler';

export const disconnectStatsChannel = (handler: DisconnectStatsHandler): Channel<'disconnect-stats'> =>
    defineChannel({
        name: 'disconnect-stats',
        schema: object({}),
        run: () => handler.handle(),
    });
