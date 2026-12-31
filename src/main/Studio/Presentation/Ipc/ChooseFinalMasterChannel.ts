import * as v from 'valibot';
import type { ChooseFinalMasterHandler } from '../../Application/ChooseFinalMaster/ChooseFinalMasterHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseFinalMasterChannel = (handler: ChooseFinalMasterHandler, show: ShowSongHandler): Channel<'choose-final-master'> =>
    defineChannel({
        name: 'choose-final-master',
        schema: object({ songId: id(), linkId: v.nullable(id()) }),
        run: (input) => {
            handler.handle({ songId: idOf(input.songId), linkId: input.linkId === null ? null : idOf(input.linkId) });
            return show.handle(idOf(input.songId));
        },
    });
