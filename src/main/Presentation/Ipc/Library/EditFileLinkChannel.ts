import * as v from 'valibot';
import type { EditFileLinkHandler } from '../../../Application/Library/EditFileLink/EditFileLinkHandler';
import { LINK_LABEL_MAX } from '../../../Domain/Library/FileLink';
import { FILE_KINDS } from '../../../Domain/Library/FileKind';
import { MASTER_VERSION_MAX, MASTER_VERSION_MIN } from '../../../Domain/Library/MasterVersion';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, int, object, text } from '../Payload';

export const editFileLinkChannel = (handler: EditFileLinkHandler): Channel<'edit-file-link'> =>
    defineChannel({
        name: 'edit-file-link',
        schema: object({
            linkId: id(),
            label: v.nullable(text(LINK_LABEL_MAX)),
            kind: choice(FILE_KINDS),
            version: v.nullable(int(MASTER_VERSION_MIN, MASTER_VERSION_MAX)),
        }),
        run: (input) => handler.handle({ linkId: idOf(input.linkId), label: input.label, kind: input.kind, version: input.version }),
    });
