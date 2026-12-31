import type { ShowLibraryHandler } from '../../Application/ShowLibrary/ShowLibraryHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showLibraryChannel = (handler: ShowLibraryHandler): Channel<'show-library'> =>
    defineChannel({ name: 'show-library', schema: empty(), run: () => handler.handle() });
