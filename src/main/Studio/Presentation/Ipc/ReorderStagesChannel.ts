import type { ReorderStagesHandler } from '../../Application/ReorderStages/ReorderStagesHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const STAGES_MAX = 60;

export const reorderStagesChannel = (handler: ReorderStagesHandler, show: ShowSongHandler): Channel<'reorder-stages'> =>
    defineChannel({
        name: 'reorder-stages',
        schema: object({ songId: id(), stageIds: list(id(), STAGES_MAX) }),
        run: (input) => {
            handler.handle({ songId: idOf(input.songId), stageIds: input.stageIds.map((stageId) => idOf<'Stage'>(stageId)) });
            return show.handle(idOf(input.songId));
        },
    });
