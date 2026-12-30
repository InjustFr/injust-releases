import type { UnmatchStatRowHandler } from '../../Application/UnmatchStatRow/UnmatchStatRowHandler';
import type { Id } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const unmatchStatRowChannel = (handler: UnmatchStatRowHandler): Channel<'unmatch-stat-row'> =>
    defineChannel({
        name: 'unmatch-stat-row',
        schema: object({ rowId: id() }),
        run: (input) => handler.handle({ rowId: input.rowId as Id<'StatRow'> }),
    });
