import * as v from 'valibot';
import type { DescribeStageHandler } from '../../../Application/Studio/DescribeStage/DescribeStageHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { STAGE_NOTES_MAX } from '../../../Domain/Studio/Stage';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, text } from '../Payload';

export const describeStageChannel = (handler: DescribeStageHandler): Channel<'describe-stage'> =>
    defineChannel({
        name: 'describe-stage',
        schema: object({ stageId: id(), notes: v.nullable(text(STAGE_NOTES_MAX)) }),
        run: (input) => handler.handle({ stageId: idOf(input.stageId), notes: input.notes }),
    });
