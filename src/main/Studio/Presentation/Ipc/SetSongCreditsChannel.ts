import * as v from 'valibot';
import type { SetSongCreditsHandler } from '../../Application/SetSongCredits/SetSongCreditsHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { CREDIT_ROLES } from '../../../Credits/Domain/CreditRole';
import { CREDITS_MAX, INSTRUMENT_MAX, WRITERS_MAX } from '../../../Credits/Domain/SongCredits';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, flag, id, integer, list, object, text } from '../../../Shared/Presentation/Ipc/Payload';

const LIST_SLACK = 2;

export const setSongCreditsChannel = (handler: SetSongCreditsHandler, show: ShowSongHandler): Channel<'set-song-credits'> =>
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
        run: (input) => {
            handler.handle({
                songId: idOf(input.songId),
                writers: input.writers.map((writer) => ({ ...writer, contributorId: idOf(writer.contributorId) })),
                credits: input.credits.map((credit) => ({ ...credit, contributorId: idOf(credit.contributorId) })),
            });
            return show.handle(idOf(input.songId));
        },
    });
