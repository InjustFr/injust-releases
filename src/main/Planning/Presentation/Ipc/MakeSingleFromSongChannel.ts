import * as v from 'valibot';
import type { MakeSingleFromSongHandler } from '../../Application/MakeSingleFromSong/MakeSingleFromSongHandler';
import { RELEASE_TITLE_MAX } from '../../../Catalog/Domain/Release';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object, title } from '../../../Shared/Presentation/Ipc/Payload';

export const makeSingleFromSongChannel = (handler: MakeSingleFromSongHandler): Channel<'make-single-from-song'> =>
    defineChannel({
        name: 'make-single-from-song',
        schema: object({ songId: id(), title: title(RELEASE_TITLE_MAX), releaseOn: v.nullable(day()) }),
        run: (input) =>
            handler.handle({
                songId: idOf(input.songId),
                title: input.title,
                releaseOn: DayParameter.nullable(input.releaseOn),
            }),
    });
