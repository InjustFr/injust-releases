import * as v from 'valibot';
import type { EditSongLyricsHandler } from '../../../Application/Studio/EditSongLyrics/EditSongLyricsHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { LYRICS_MAX } from '../../../Domain/Studio/Lyrics';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, text } from '../Payload';

export const editSongLyricsChannel = (handler: EditSongLyricsHandler): Channel<'edit-song-lyrics'> =>
    defineChannel({
        name: 'edit-song-lyrics',
        schema: object({ songId: id(), lyrics: v.nullable(text(LYRICS_MAX)) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), lyrics: input.lyrics }),
    });
