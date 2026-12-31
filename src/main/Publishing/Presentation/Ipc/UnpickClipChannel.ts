import type { UnpickClipHandler } from '../../Application/UnpickClip/UnpickClipHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const unpickClipChannel = (handler: UnpickClipHandler): Channel<'unpick-clip'> =>
    defineChannel({
        name: 'unpick-clip',
        schema: object({ linkId: id() }),
        run: (input) => handler.handle({ linkId: idOf<'FileLink'>(input.linkId) }),
    });
