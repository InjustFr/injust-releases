import * as v from 'valibot';
import type { EditArtistIdentityHandler } from '../../Application/EditArtistIdentity/EditArtistIdentityHandler';
import type { ShowSettingsHandler } from '../../../Overview/Application/ShowSettings/ShowSettingsHandler';
import { ARTIST_NAME_MAX, LABEL_NAME_MAX } from '../../Domain/ArtistIdentity';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const editArtistIdentityChannel = (handler: EditArtistIdentityHandler, show: ShowSettingsHandler): Channel<'edit-artist-identity'> =>
    defineChannel({
        name: 'edit-artist-identity',
        schema: object({ artistName: v.nullable(text(ARTIST_NAME_MAX)), labelName: v.nullable(text(LABEL_NAME_MAX)) }),
        run: (input) => {
            handler.handle(input);
            return show.handle();
        },
    });
