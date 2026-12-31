import type { ReorderStagesHandler } from '../../Application/ReorderStages/ReorderStagesHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const STAGES_MAX = 60;

export const reorderStagesChannel = (handler: ReorderStagesHandler): Channel<'reorder-stages'> =>
    defineChannel({
        name: 'reorder-stages',
        schema: object({ songId: id(), stageIds: list(id(), STAGES_MAX) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), stageIds: input.stageIds.map((stageId) => idOf<'Stage'>(stageId)) }),
    });
