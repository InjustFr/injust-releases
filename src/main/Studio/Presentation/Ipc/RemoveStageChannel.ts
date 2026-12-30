import type { RemoveStageHandler } from '../../Application/RemoveStage/RemoveStageHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const removeStageChannel = (handler: RemoveStageHandler): Channel<'remove-stage'> =>
    defineChannel({
        name: 'remove-stage',
        schema: object({ stageId: id() }),
        run: (input) => handler.handle({ stageId: idOf(input.stageId) }),
    });
