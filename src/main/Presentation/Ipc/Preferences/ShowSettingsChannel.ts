import type { ShowSettingsHandler } from '../../../Application/Preferences/ShowSettings/ShowSettingsHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showSettingsChannel = (handler: ShowSettingsHandler): Channel<'show-settings'> =>
    defineChannel({ name: 'show-settings', schema: empty(), run: () => handler.handle() });
