import type { CompleteSongStagesHandler } from '../../../Application/Studio/CompleteSongStages/CompleteSongStagesHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const completeSongStagesChannel = (handler: CompleteSongStagesHandler): Channel<'complete-song-stages'> =>
    defineChannel({
        name: 'complete-song-stages',
        schema: object({ songId: id() }),
        run: (input) => handler.handle({ songId: idOf(input.songId) }),
    });
