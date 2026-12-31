import * as v from 'valibot';
import type { EditReleaseGenresHandler } from '../../Application/EditReleaseGenres/EditReleaseGenresHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { GENRE_MAX } from '../../Domain/ReleaseGenres';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const editReleaseGenresChannel = (handler: EditReleaseGenresHandler, show: ShowReleaseHandler): Channel<'edit-release-genres'> =>
    defineChannel({
        name: 'edit-release-genres',
        schema: object({ releaseId: id(), genre: v.nullable(text(GENRE_MAX)), subgenre: v.nullable(text(GENRE_MAX)) }),
        run: (input) => {
            handler.handle({ ...input, releaseId: idOf(input.releaseId) });
            return show.handle(idOf(input.releaseId));
        },
    });
