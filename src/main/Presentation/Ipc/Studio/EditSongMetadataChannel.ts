import * as v from 'valibot';
import type { EditSongMetadataHandler } from '../../../Application/Studio/EditSongMetadata/EditSongMetadataHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { PUBLISHER_MAX, VERSION_LABEL_MAX } from '../../../Domain/Studio/SongMetadata';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { flag, id, integer, object, text } from '../Payload';

const CODE_MAX = 32;
const BRACKETS = 2;

export const editSongMetadataChannel = (handler: EditSongMetadataHandler): Channel<'edit-song-metadata'> =>
    defineChannel({
        name: 'edit-song-metadata',
        schema: object({
            songId: id(),
            versionLabel: v.nullable(text(VERSION_LABEL_MAX + BRACKETS)),
            language: v.nullable(text(CODE_MAX)),
            explicit: v.nullable(flag()),
            instrumental: flag(),
            previewStartSeconds: v.nullable(integer()),
            iswc: v.nullable(text(CODE_MAX)),
            publisher: v.nullable(text(PUBLISHER_MAX)),
            followPhono: flag(),
        }),
        run: (input) => handler.handle({ ...input, songId: idOf(input.songId) }),
    });
