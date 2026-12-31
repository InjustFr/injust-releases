import * as v from 'valibot';
import type { EditReleaseHandler } from '../../Application/EditRelease/EditReleaseHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { RELEASE_NOTES_MAX, RELEASE_TITLE_MAX } from '../../Domain/Release';
import { RELEASE_TONES } from '../../Domain/ReleaseTone';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object, text, title } from '../../../Shared/Presentation/Ipc/Payload';

const UPC_MAX = 32;

export const editReleaseChannel = (handler: EditReleaseHandler, show: ShowReleaseHandler): Channel<'edit-release'> =>
    defineChannel({
        name: 'edit-release',
        schema: object({
            id: id(),
            title: title(RELEASE_TITLE_MAX),
            upc: v.nullable(text(UPC_MAX)),
            notes: v.nullable(text(RELEASE_NOTES_MAX)),
            tone: choice(RELEASE_TONES),
        }),
        run: (input) => {
            handler.handle({ ...input, id: idOf(input.id) });
            return show.handle(idOf(input.id));
        },
    });
