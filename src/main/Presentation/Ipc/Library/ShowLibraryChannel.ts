import type { ShowLibraryHandler } from '../../../Application/Library/ShowLibrary/ShowLibraryHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showLibraryChannel = (handler: ShowLibraryHandler): Channel<'show-library'> =>
    defineChannel({ name: 'show-library', schema: empty(), run: () => handler.handle() });
