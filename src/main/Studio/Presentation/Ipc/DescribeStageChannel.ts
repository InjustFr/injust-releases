import * as v from 'valibot';
import type { DescribeStageHandler } from '../../Application/DescribeStage/DescribeStageHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { STAGE_NOTES_MAX } from '../../Domain/Stage';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const describeStageChannel = (handler: DescribeStageHandler, show: ShowSongHandler): Channel<'describe-stage'> =>
    defineChannel({
        name: 'describe-stage',
        schema: object({ stageId: id(), notes: v.nullable(text(STAGE_NOTES_MAX)) }),
        run: (input) => show.handle(handler.handle({ stageId: idOf(input.stageId), notes: input.notes })),
    });
