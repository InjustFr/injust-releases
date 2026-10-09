import * as v from 'valibot';
import type { SetSongCreditsHandler } from '../../../Application/Credits/SetSongCredits/SetSongCreditsHandler';
import { CREDIT_ROLES } from '../../../Domain/Credits/CreditRole';
import { CREDITS_MAX, INSTRUMENT_MAX, WRITERS_MAX } from '../../../Domain/Credits/SongCredits';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, flag, id, integer, list, object, text } from '../Payload';

const LIST_SLACK = 2;

export const setSongCreditsChannel = (handler: SetSongCreditsHandler): Channel<'set-song-credits'> =>
    defineChannel({
        name: 'set-song-credits',
        schema: object({
            songId: id(),
            writers: list(
                object({ contributorId: id(), lyrics: flag(), music: flag(), shareBp: v.nullable(integer()) }),
                WRITERS_MAX * LIST_SLACK,
            ),
            credits: list(
                object({ contributorId: id(), role: choice(CREDIT_ROLES), instrument: v.nullable(text(INSTRUMENT_MAX)) }),
                CREDITS_MAX * LIST_SLACK,
            ),
        }),
        run: (input) =>
            handler.handle({
                songId: idOf(input.songId),
                writers: input.writers.map((writer) => ({ ...writer, contributorId: idOf(writer.contributorId) })),
                credits: input.credits.map((credit) => ({ ...credit, contributorId: idOf(credit.contributorId) })),
            }),
    });
