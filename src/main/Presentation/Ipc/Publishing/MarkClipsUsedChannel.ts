import * as v from 'valibot';
import type { MarkClipsUsedHandler } from '../../../Application/Publishing/MarkClipsUsed/MarkClipsUsedHandler';
import { CLIP_IMPORT_ENTRIES } from '../../../Domain/Publishing/PublishingConstants';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, list, object } from '../Payload';

export const markClipsUsedChannel = (handler: MarkClipsUsedHandler): Channel<'mark-clips-used'> =>
    defineChannel({
        name: 'mark-clips-used',
        schema: object({ clips: list(object({ linkId: id(), on: v.nullable(day()) }), CLIP_IMPORT_ENTRIES) }),
        run: (input) =>
            handler.handle({
                clips: input.clips.map((clip) => ({ linkId: idOf<'FileLink'>(clip.linkId), on: DayParameter.nullable(clip.on) })),
            }),
    });
