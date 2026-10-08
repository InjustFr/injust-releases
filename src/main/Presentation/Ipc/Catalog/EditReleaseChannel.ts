import * as v from 'valibot';
import type { EditReleaseHandler } from '../../../Application/Catalog/EditRelease/EditReleaseHandler';
import { RELEASE_NOTES_MAX, RELEASE_TITLE_MAX } from '../../../Domain/Catalog/Release';
import { RELEASE_TONES } from '../../../Domain/Catalog/ReleaseTone';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object, text, title } from '../Payload';

const UPC_MAX = 32;

export const editReleaseChannel = (handler: EditReleaseHandler): Channel<'edit-release'> =>
    defineChannel({
        name: 'edit-release',
        schema: object({
            id: id(),
            title: title(RELEASE_TITLE_MAX),
            upc: v.nullable(text(UPC_MAX)),
            notes: v.nullable(text(RELEASE_NOTES_MAX)),
            tone: choice(RELEASE_TONES),
        }),
        run: (input) => handler.handle({ ...input, id: idOf(input.id) }),
    });
