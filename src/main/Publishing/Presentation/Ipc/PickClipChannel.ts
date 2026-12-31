import type { PickClipHandler } from '../../Application/PickClip/PickClipHandler';
import { PostKey } from '../../Domain/PostKey';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { clipPostKey, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const pickClipChannel = (handler: PickClipHandler): Channel<'pick-clip'> =>
    defineChannel({
        name: 'pick-clip',
        schema: object({ linkId: id(), postKey: clipPostKey() }),
        run: (input) => handler.handle({ linkId: idOf<'FileLink'>(input.linkId), postKey: PostKey.parse(input.postKey) }),
    });
