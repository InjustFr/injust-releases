import * as v from 'valibot';
import type { CreateReleaseHandler } from '../../Application/CreateRelease/CreateReleaseHandler';
import { RELEASE_TITLE_MAX } from '../../../Catalog/Domain/Release';
import { RELEASE_TONES } from '../../../Catalog/Domain/ReleaseTone';
import { RELEASE_TYPES } from '../../../Catalog/Domain/ReleaseType';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, object, title } from '../../../Shared/Presentation/Ipc/Payload';

export const createReleaseChannel = (handler: CreateReleaseHandler): Channel<'create-release'> =>
    defineChannel({
        name: 'create-release',
        schema: object({
            title: title(RELEASE_TITLE_MAX),
            type: choice(RELEASE_TYPES),
            releaseOn: v.nullable(day()),
            tone: v.nullable(choice(RELEASE_TONES)),
        }),
        run: (input) => handler.handle({ ...input, releaseOn: DayParameter.nullable(input.releaseOn) }),
    });
