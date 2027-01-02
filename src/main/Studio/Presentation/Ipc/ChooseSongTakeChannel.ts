import * as v from 'valibot';
import type { ChooseSongTakeHandler } from '../../Application/ChooseSongTake/ChooseSongTakeHandler';
import { SONG_TAKES } from '../../Domain/SongTake';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseSongTakeChannel = (handler: ChooseSongTakeHandler, show: ShowSongHandler): Channel<'choose-song-take'> =>
    defineChannel({
        name: 'choose-song-take',
        schema: object({ songId: id(), take: v.nullable(choice(SONG_TAKES)) }),
        run: (input) => {
            handler.handle({ songId: idOf(input.songId), take: input.take });
            return show.handle(idOf(input.songId));
        },
    });
