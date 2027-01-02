import * as v from 'valibot';
import type { ChooseSongClosenessHandler } from '../../Application/ChooseSongCloseness/ChooseSongClosenessHandler';
import { SONG_CLOSENESSES } from '../../Domain/SongCloseness';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseSongClosenessChannel = (handler: ChooseSongClosenessHandler, show: ShowSongHandler): Channel<'choose-song-closeness'> =>
    defineChannel({
        name: 'choose-song-closeness',
        schema: object({ songId: id(), closeness: v.nullable(choice(SONG_CLOSENESSES)) }),
        run: (input) => {
            handler.handle({ songId: idOf(input.songId), closeness: input.closeness });
            return show.handle(idOf(input.songId));
        },
    });
