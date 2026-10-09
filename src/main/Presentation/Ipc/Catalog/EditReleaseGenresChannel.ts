import * as v from 'valibot';
import type { EditReleaseGenresHandler } from '../../../Application/Catalog/EditReleaseGenres/EditReleaseGenresHandler';
import { GENRE_MAX } from '../../../Domain/Catalog/ReleaseGenres';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, text } from '../Payload';

export const editReleaseGenresChannel = (handler: EditReleaseGenresHandler): Channel<'edit-release-genres'> =>
    defineChannel({
        name: 'edit-release-genres',
        schema: object({ releaseId: id(), genre: v.nullable(text(GENRE_MAX)), subgenre: v.nullable(text(GENRE_MAX)) }),
        run: (input) => handler.handle({ ...input, releaseId: idOf(input.releaseId) }),
    });
