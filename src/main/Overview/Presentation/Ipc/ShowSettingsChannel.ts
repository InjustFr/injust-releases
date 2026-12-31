import type { ShowSettingsHandler } from '../../Application/ShowSettings/ShowSettingsHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showSettingsChannel = (handler: ShowSettingsHandler): Channel<'show-settings'> =>
    defineChannel({ name: 'show-settings', schema: empty(), run: () => handler.handle() });
