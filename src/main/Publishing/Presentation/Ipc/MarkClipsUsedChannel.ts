import * as v from 'valibot';
import type { MarkClipsUsedHandler } from '../../Application/MarkClipsUsed/MarkClipsUsedHandler';
import { CLIP_IMPORT_ENTRIES } from '../../Domain/PublishingConstants';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const markClipsUsedChannel = (handler: MarkClipsUsedHandler): Channel<'mark-clips-used'> =>
    defineChannel({
        name: 'mark-clips-used',
        schema: object({ clips: list(object({ linkId: id(), on: v.nullable(day()) }), CLIP_IMPORT_ENTRIES) }),
        run: (input) =>
            handler.handle({
                clips: input.clips.map((clip) => ({ linkId: idOf<'FileLink'>(clip.linkId), on: DayParameter.nullable(clip.on) })),
            }),
    });
