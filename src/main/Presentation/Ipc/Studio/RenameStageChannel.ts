import * as v from 'valibot';
import type { RenameStageHandler } from '../../../Application/Studio/RenameStage/RenameStageHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { STAGE_TITLE_MAX } from '../../../Domain/Studio/Stage';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, text } from '../Payload';

export const renameStageChannel = (handler: RenameStageHandler): Channel<'rename-stage'> =>
    defineChannel({
        name: 'rename-stage',
        schema: object({ stageId: id(), title: v.nullable(text(STAGE_TITLE_MAX)) }),
        run: (input) => handler.handle({ stageId: idOf(input.stageId), title: input.title }),
    });
