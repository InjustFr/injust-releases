import * as v from 'valibot';
import type { ImportClipsHandler } from '../../Application/ImportClips/ImportClipsHandler';
import { POST_KINDS } from '../../Domain/PostKind';
import { CLIP_IMPORT_ENTRIES } from '../../Domain/PublishingConstants';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { LibraryPath } from '../../../Library/Domain/LibraryPath';
import { choice, flag, id, list, object, path, PATH_MAX, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';
import { clipTarget, clipTargetOf } from './PreviewClipImportChannel';

function relativePath() {
    return v.pipe(
        v.string(ValidationKey.InvalidPath),
        v.maxLength(PATH_MAX, ValidationKey.InvalidPath),
        v.check((value) => value !== '.' && LibraryPath.isSafeRelative(value), ValidationKey.InvalidPath),
    );
}

export const importClipsChannel = (handler: ImportClipsHandler): Channel<'import-clips'> =>
    defineChannel({
        name: 'import-clips',
        schema: object({
            target: clipTarget(),
            folder: path(),
            files: list(
                object({ path: relativePath(), songId: v.nullable(id()), kind: v.nullable(choice(POST_KINDS)) }),
                CLIP_IMPORT_ENTRIES,
            ),
            linkFolder: flag(),
        }),
        run: (input) =>
            handler.handle({
                target: clipTargetOf(input.target),
                folder: input.folder,
                files: input.files.map((file) => ({
                    path: file.path,
                    songId: file.songId === null ? null : idOf<'Song'>(file.songId),
                    kind: file.kind,
                })),
                linkFolder: input.linkFolder,
            }),
    });
