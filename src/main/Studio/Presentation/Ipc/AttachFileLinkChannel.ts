import type { AttachFileLinkHandler } from '../../Application/AttachFileLink/AttachFileLinkHandler';
import { LinkTargetType } from '../../../Library/Domain/LinkTarget';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

const SONG_SIDE = [LinkTargetType.Song, LinkTargetType.Stage] as const;

export const attachFileLinkChannel = (handler: AttachFileLinkHandler): Channel<'attach-file-link'> =>
    defineChannel({
        name: 'attach-file-link',
        schema: object({ linkId: id(), target: object({ type: choice(SONG_SIDE), id: id() }) }),
        run: (input) => handler.handle({ linkId: idOf(input.linkId), target: { type: input.target.type, id: input.target.id } }),
    });
