import type { RemoveStageHandler } from '../../../Application/Studio/RemoveStage/RemoveStageHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const removeStageChannel = (handler: RemoveStageHandler): Channel<'remove-stage'> =>
    defineChannel({
        name: 'remove-stage',
        schema: object({ stageId: id() }),
        run: (input) => handler.handle({ stageId: idOf(input.stageId) }),
    });
