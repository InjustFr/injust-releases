import * as v from 'valibot';
import type { EditSongHandler } from '../../Application/EditSong/EditSongHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { SONG_NOTES_MAX, SONG_TITLE_MAX } from '../../Domain/Song';
import { TUNING_MAX } from '../../Domain/SongTraits';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, number, object, text, title } from '../../../Shared/Presentation/Ipc/Payload';

const CODE_MAX = 32;

export const editSongChannel = (handler: EditSongHandler, show: ShowSongHandler): Channel<'edit-song'> =>
    defineChannel({
        name: 'edit-song',
        schema: object({
            id: id(),
            title: title(SONG_TITLE_MAX),
            bpm: v.nullable(number()),
            key: v.nullable(text(CODE_MAX)),
            tuning: v.nullable(text(TUNING_MAX)),
            durationSeconds: v.nullable(number()),
            isrc: v.nullable(text(CODE_MAX)),
            notes: v.nullable(text(SONG_NOTES_MAX)),
        }),
        run: (input) => {
            handler.handle({ ...input, id: idOf(input.id) });
            return show.handle(idOf(input.id));
        },
    });
