import * as v from 'valibot';
import type { EditSongLyricsHandler } from '../../Application/EditSongLyrics/EditSongLyricsHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { LYRICS_MAX } from '../../Domain/Lyrics';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const editSongLyricsChannel = (handler: EditSongLyricsHandler, show: ShowSongHandler): Channel<'edit-song-lyrics'> =>
    defineChannel({
        name: 'edit-song-lyrics',
        schema: object({ songId: id(), lyrics: v.nullable(text(LYRICS_MAX)) }),
        run: (input) => {
            handler.handle({ songId: idOf(input.songId), lyrics: input.lyrics });
            return show.handle(idOf(input.songId));
        },
    });
