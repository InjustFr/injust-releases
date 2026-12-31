import type { UndoClipImportHandler } from '../../Application/UndoClipImport/UndoClipImportHandler';
import { CLIP_IMPORT_ENTRIES } from '../../Domain/PublishingConstants';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const undoClipImportChannel = (handler: UndoClipImportHandler): Channel<'undo-clip-import'> =>
    defineChannel({
        name: 'undo-clip-import',
        schema: object({ linkIds: list(id(), CLIP_IMPORT_ENTRIES + 1) }),
        run: (input) => handler.handle({ linkIds: input.linkIds.map((linkId) => idOf<'FileLink'>(linkId)) }),
    });
