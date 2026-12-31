import type { CompleteSongStagesHandler } from '../../Application/CompleteSongStages/CompleteSongStagesHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const completeSongStagesChannel = (handler: CompleteSongStagesHandler, show: ShowSongHandler): Channel<'complete-song-stages'> =>
    defineChannel({
        name: 'complete-song-stages',
        schema: object({ songId: id() }),
        run: (input) => {
            handler.handle({ songId: idOf(input.songId) });
            return show.handle(idOf(input.songId));
        },
    });
