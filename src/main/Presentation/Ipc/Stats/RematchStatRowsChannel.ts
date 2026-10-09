import type { RematchStatRowsHandler } from '../../../Application/Stats/RematchStatRows/RematchStatRowsHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const rematchStatRowsChannel = (handler: RematchStatRowsHandler): Channel<'rematch-stat-rows'> =>
    defineChannel({ name: 'rematch-stat-rows', schema: empty(), run: () => handler.handle() });
