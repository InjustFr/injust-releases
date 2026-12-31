import * as v from 'valibot';
import type { RenameStageHandler } from '../../Application/RenameStage/RenameStageHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { STAGE_TITLE_MAX } from '../../Domain/Stage';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const renameStageChannel = (handler: RenameStageHandler, show: ShowSongHandler): Channel<'rename-stage'> =>
    defineChannel({
        name: 'rename-stage',
        schema: object({ stageId: id(), title: v.nullable(text(STAGE_TITLE_MAX)) }),
        run: (input) => show.handle(handler.handle({ stageId: idOf(input.stageId), title: input.title })),
    });
