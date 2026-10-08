import type { ReorderStagesHandler } from '../../../Application/Studio/ReorderStages/ReorderStagesHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, list, object } from '../Payload';

export const STAGES_MAX = 60;

export const reorderStagesChannel = (handler: ReorderStagesHandler): Channel<'reorder-stages'> =>
    defineChannel({
        name: 'reorder-stages',
        schema: object({ songId: id(), stageIds: list(id(), STAGES_MAX) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), stageIds: input.stageIds.map((stageId) => idOf<'Stage'>(stageId)) }),
    });
