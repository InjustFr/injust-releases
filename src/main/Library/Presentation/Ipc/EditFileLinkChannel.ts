import * as v from 'valibot';
import type { EditFileLinkHandler } from '../../Application/EditFileLink/EditFileLinkHandler';
import { LINK_LABEL_MAX } from '../../Domain/FileLink';
import { FILE_KINDS } from '../../Domain/FileKind';
import { MASTER_VERSION_MAX, MASTER_VERSION_MIN } from '../../Domain/MasterVersion';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, int, object, text } from '../../../Shared/Presentation/Ipc/Payload';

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
