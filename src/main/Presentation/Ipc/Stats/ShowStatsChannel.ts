import type { ShowStatsHandler } from '../../../Application/Stats/ShowStats/ShowStatsHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showStatsChannel = (handler: ShowStatsHandler): Channel<'show-stats'> =>
    defineChannel({ name: 'show-stats', schema: empty(), run: () => handler.handle() });
