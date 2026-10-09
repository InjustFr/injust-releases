import type { UndoClipImportHandler } from '../../../Application/Publishing/UndoClipImport/UndoClipImportHandler';
import { CLIP_IMPORT_ENTRIES } from '../../../Domain/Publishing/PublishingConstants';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, list, object } from '../Payload';

export const undoClipImportChannel = (handler: UndoClipImportHandler): Channel<'undo-clip-import'> =>
    defineChannel({
        name: 'undo-clip-import',
        schema: object({ linkIds: list(id(), CLIP_IMPORT_ENTRIES + 1) }),
        run: (input) => handler.handle({ linkIds: input.linkIds.map((linkId) => idOf<'FileLink'>(linkId)) }),
    });
