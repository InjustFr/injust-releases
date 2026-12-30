import * as v from 'valibot';
import type { MatchStatRowHandler } from '../../Application/MatchStatRow/MatchStatRowHandler';
import type { Id } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { anyPostKey, id, object, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

export const matchStatRowChannel = (handler: MatchStatRowHandler): Channel<'match-stat-row'> =>
    defineChannel({
        name: 'match-stat-row',
        schema: object({
            rowId: id(),
            to: v.variant(
                'type',
                [
                    object({ type: v.literal('song'), songId: id() }),
                    object({ type: v.literal('post'), key: anyPostKey() }),
                    object({ type: v.literal('ignore') }),
                ],
                ValidationKey.InvalidChoice,
            ),
        }),
        run: (input) =>
            handler.handle({
                rowId: input.rowId as Id<'StatRow'>,
                to:
                    input.to.type === 'song'
                        ? { type: 'song', songId: input.to.songId as Id<'Song'> }
                        : input.to.type === 'post'
                          ? { type: 'post', key: input.to.key }
                          : { type: 'ignore' },
            }),
    });
