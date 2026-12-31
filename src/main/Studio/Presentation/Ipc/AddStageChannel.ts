import * as v from 'valibot';
import type { AddStageHandler } from '../../Application/AddStage/AddStageHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { WORK_STATUSES, WorkStatus } from '../../../Shared/Domain/WorkStatus';
import { STAGE_NOTES_MAX, STAGE_TITLE_MAX } from '../../Domain/Stage';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, int, object, text, title } from '../../../Shared/Presentation/Ipc/Payload';
import { STAGES_MAX } from './ReorderStagesChannel';

export const addStageChannel = (handler: AddStageHandler, show: ShowSongHandler): Channel<'add-stage'> =>
    defineChannel({
        name: 'add-stage',
        schema: object({
            songId: id(),
            title: title(STAGE_TITLE_MAX),
            position: v.nullable(int(0, STAGES_MAX - 1)),
            status: v.optional(choice(WORK_STATUSES), WorkStatus.Todo),
            notes: v.optional(v.nullable(text(STAGE_NOTES_MAX)), null),
        }),
        run: (input) => {
            handler.handle({
                songId: idOf(input.songId),
                title: input.title,
                position: input.position,
                status: input.status,
                notes: input.notes,
            });
            return show.handle(idOf(input.songId));
        },
    });
