import type { RematchStatRowsHandler } from '../../Application/RematchStatRows/RematchStatRowsHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const rematchStatRowsChannel = (handler: RematchStatRowsHandler): Channel<'rematch-stat-rows'> =>
    defineChannel({ name: 'rematch-stat-rows', schema: empty(), run: () => handler.handle() });
