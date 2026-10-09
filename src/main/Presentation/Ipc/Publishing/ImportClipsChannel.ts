import * as v from 'valibot';
import type { ImportClipsHandler } from '../../../Application/Publishing/ImportClips/ImportClipsHandler';
import { POST_KINDS } from '../../../Domain/Publishing/PostKind';
import { CLIP_IMPORT_ENTRIES } from '../../../Domain/Publishing/PublishingConstants';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import { choice, flag, id, list, object, path, PATH_MAX, ValidationKey } from '../Payload';
import { clipTarget } from './PreviewClipImportChannel';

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
                target: { type: input.target.type, id: input.target.id },
                folder: input.folder,
                files: input.files.map((file) => ({
                    path: file.path,
                    songId: file.songId === null ? null : idOf<'Song'>(file.songId),
                    kind: file.kind,
                })),
                linkFolder: input.linkFolder,
            }),
    });
