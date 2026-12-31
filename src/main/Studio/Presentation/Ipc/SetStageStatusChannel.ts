import type { SetStageStatusHandler } from '../../Application/SetStageStatus/SetStageStatusHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { WORK_STATUSES } from '../../../Shared/Domain/WorkStatus';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const setStageStatusChannel = (handler: SetStageStatusHandler, show: ShowSongHandler): Channel<'set-stage-status'> =>
    defineChannel({
        name: 'set-stage-status',
        schema: object({ stageId: id(), status: choice(WORK_STATUSES) }),
        run: (input) => show.handle(handler.handle({ stageId: idOf(input.stageId), status: input.status })),
    });
