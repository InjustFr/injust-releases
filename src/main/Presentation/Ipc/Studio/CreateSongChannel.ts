import type { CreateSongHandler } from '../../../Application/Studio/CreateSong/CreateSongHandler';
import { SONG_TITLE_MAX } from '../../../Domain/Studio/Song';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { object, title } from '../Payload';

export const createSongChannel = (handler: CreateSongHandler): Channel<'create-song'> =>
    defineChannel({
        name: 'create-song',
        schema: object({ title: title(SONG_TITLE_MAX) }),
        run: (input) => handler.handle({ title: input.title }),
    });
