import * as v from 'valibot';
import type { EditArtistIdentityHandler } from '../../../Application/Preferences/EditArtistIdentity/EditArtistIdentityHandler';
import { ARTIST_NAME_MAX, LABEL_NAME_MAX } from '../../../Domain/Preferences/ArtistIdentity';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { object, text } from '../Payload';

export const editArtistIdentityChannel = (handler: EditArtistIdentityHandler): Channel<'edit-artist-identity'> =>
    defineChannel({
        name: 'edit-artist-identity',
        schema: object({ artistName: v.nullable(text(ARTIST_NAME_MAX)), labelName: v.nullable(text(LABEL_NAME_MAX)) }),
        run: (input) => handler.handle(input),
    });
