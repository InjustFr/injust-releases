import * as v from 'valibot';
import type { ReplacePostSeriesHandler } from '../../Application/ReplacePostSeries/ReplacePostSeriesHandler';
import { PostKey } from '../../Domain/PostKey';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, anyPostKey } from '../../../Shared/Presentation/Ipc/Payload';

export const replacePostSeriesChannel = (handler: ReplacePostSeriesHandler): Channel<'replace-post-series'> =>
    defineChannel({
        name: 'replace-post-series',
        schema: object({ key: anyPostKey(), seriesId: id(), songId: v.optional(v.nullable(id())) }),
        run: (input) =>
            handler.handle({
                key: PostKey.parse(input.key),
                seriesId: idOf(input.seriesId),
                ...(input.songId === undefined ? {} : { songId: input.songId === null ? null : idOf<'Song'>(input.songId) }),
            }),
    });
