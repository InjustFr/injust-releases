import * as v from 'valibot';
import type { ReplacePostSeriesHandler } from '../../../Application/Publishing/ReplacePostSeries/ReplacePostSeriesHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, anyPostKey } from '../Payload';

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
