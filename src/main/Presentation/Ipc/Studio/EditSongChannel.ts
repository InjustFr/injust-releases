import * as v from 'valibot';
import type { EditSongHandler } from '../../../Application/Studio/EditSong/EditSongHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { SONG_NOTES_MAX, SONG_TITLE_MAX } from '../../../Domain/Studio/Song';
import { TUNING_MAX } from '../../../Domain/Studio/SongTraits';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, number, object, text, title } from '../Payload';

const CODE_MAX = 32;

export const editSongChannel = (handler: EditSongHandler): Channel<'edit-song'> =>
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
        run: (input) => handler.handle({ ...input, id: idOf(input.id) }),
    });
