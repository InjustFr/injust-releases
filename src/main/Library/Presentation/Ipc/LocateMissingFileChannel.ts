import type { LocateMissingFileHandler } from '../../Application/LocateMissingFile/LocateMissingFileHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const locateMissingFileChannel = (handler: LocateMissingFileHandler): Channel<'locate-missing-file'> =>
    defineChannel({
        name: 'locate-missing-file',
        schema: object({ linkId: id() }),
        run: (input) => handler.handle(idOf(input.linkId)),
    });
