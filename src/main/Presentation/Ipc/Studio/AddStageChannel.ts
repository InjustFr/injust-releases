import * as v from 'valibot';
import type { AddStageHandler } from '../../../Application/Studio/AddStage/AddStageHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { STAGE_TITLE_MAX } from '../../../Domain/Studio/Stage';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, int, object, title } from '../Payload';
import { STAGES_MAX } from './ReorderStagesChannel';

export const addStageChannel = (handler: AddStageHandler): Channel<'add-stage'> =>
    defineChannel({
        name: 'add-stage',
        schema: object({ songId: id(), title: title(STAGE_TITLE_MAX), position: v.nullable(int(0, STAGES_MAX - 1)) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), title: input.title, position: input.position }),
    });
