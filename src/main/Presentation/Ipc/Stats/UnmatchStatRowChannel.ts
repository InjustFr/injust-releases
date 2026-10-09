import type { UnmatchStatRowHandler } from '../../../Application/Stats/UnmatchStatRow/UnmatchStatRowHandler';
import type { Id } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const unmatchStatRowChannel = (handler: UnmatchStatRowHandler): Channel<'unmatch-stat-row'> =>
    defineChannel({
        name: 'unmatch-stat-row',
        schema: object({ rowId: id() }),
        run: (input) => handler.handle({ rowId: input.rowId as Id<'StatRow'> }),
    });
