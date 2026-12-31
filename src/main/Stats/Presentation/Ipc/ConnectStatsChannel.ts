import * as v from 'valibot';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';
import type { ConnectStatsHandler } from '../../Application/ConnectStats/ConnectStatsHandler';
import { STATS_TOKEN_MAX } from '../../Domain/StatLimits';

export const connectStatsChannel = (handler: ConnectStatsHandler): Channel<'connect-stats'> =>
    defineChannel({
        name: 'connect-stats',
        schema: object({
            token: v.pipe(
                v.string(),
                v.trim(),
                v.regex(/^[\x21-\x7e]+$/u, ValidationKey.InvalidPayload),
                v.maxLength(STATS_TOKEN_MAX, ValidationKey.TooLong),
            ),
        }),
        run: (input) => handler.handle(input),
    });
