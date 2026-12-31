import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object } from '../../../Shared/Presentation/Ipc/Payload';
import type { UpdateStatsHandler } from '../../Application/UpdateStats/UpdateStatsHandler';

export const updateStatsChannel = (handler: UpdateStatsHandler): Channel<'update-stats'> =>
    defineChannel({
        name: 'update-stats',
        schema: object({}),
        run: () => handler.handle(),
    });
