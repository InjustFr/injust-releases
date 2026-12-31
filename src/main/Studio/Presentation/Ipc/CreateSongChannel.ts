import type { CreateSongHandler } from '../../Application/CreateSong/CreateSongHandler';
import { SONG_TITLE_MAX } from '../../Domain/Song';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, title } from '../../../Shared/Presentation/Ipc/Payload';

export const createSongChannel = (handler: CreateSongHandler): Channel<'create-song'> =>
    defineChannel({
        name: 'create-song',
        schema: object({ title: title(SONG_TITLE_MAX) }),
        run: (input) => handler.handle({ title: input.title }),
    });
