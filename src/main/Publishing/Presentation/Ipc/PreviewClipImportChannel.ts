import * as v from 'valibot';
import type { PreviewClipImportHandler } from '../../Application/PreviewClipImport/PreviewClipImportHandler';
import type { ClipImportTarget } from '../../Application/ClipImportTargets';
import type { ClipTargetRequest } from '../../../../contract/channels';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, id, object, path, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

export const CLIP_TARGET_TYPES = ['step', 'song', 'shoot'] as const;

export function clipTarget() {
    return v.variant(
        'type',
        [object({ type: choice(CLIP_TARGET_TYPES), id: id() }), object({ type: v.literal('day'), id: day(), seriesId: v.nullable(id()) })],
        ValidationKey.InvalidChoice,
    );
}

export function clipTargetOf(input: ClipTargetRequest): ClipImportTarget {
    return input.type === 'day'
        ? { type: input.type, id: input.id, seriesId: input.seriesId === null ? null : idOf<'Series'>(input.seriesId) }
        : { type: input.type, id: input.id };
}

export const previewClipImportChannel = (handler: PreviewClipImportHandler): Channel<'preview-clip-import'> =>
    defineChannel({
        name: 'preview-clip-import',
        schema: object({ target: clipTarget(), folder: path() }),
        run: (input) => handler.handle({ target: clipTargetOf(input.target), folder: input.folder }),
    });
