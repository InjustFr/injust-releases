import * as v from 'valibot';
import type { PreviewClipImportHandler } from '../../../Application/Publishing/PreviewClipImport/PreviewClipImportHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, day, id, object, path, ValidationKey } from '../Payload';

export const CLIP_TARGET_TYPES = ['step', 'song', 'shoot'] as const;

export function clipTarget() {
    return v.variant(
        'type',
        [object({ type: choice(CLIP_TARGET_TYPES), id: id() }), object({ type: v.literal('day'), id: day() })],
        ValidationKey.InvalidChoice,
    );
}

export const previewClipImportChannel = (handler: PreviewClipImportHandler): Channel<'preview-clip-import'> =>
    defineChannel({
        name: 'preview-clip-import',
        schema: object({ target: clipTarget(), folder: path() }),
        run: (input) => handler.handle({ target: { type: input.target.type, id: input.target.id }, folder: input.folder }),
    });
