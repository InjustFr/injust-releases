import type { AttachFileLinkHandler } from '../../../Application/Library/AttachFileLink/AttachFileLinkHandler';
import { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object } from '../Payload';

const SONG_SIDE = [LinkTargetType.Song, LinkTargetType.Stage] as const;

export const attachFileLinkChannel = (handler: AttachFileLinkHandler): Channel<'attach-file-link'> =>
    defineChannel({
        name: 'attach-file-link',
        schema: object({ linkId: id(), target: object({ type: choice(SONG_SIDE), id: id() }) }),
        run: (input) => handler.handle({ linkId: idOf(input.linkId), target: { type: input.target.type, id: input.target.id } }),
    });
