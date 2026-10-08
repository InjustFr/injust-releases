import * as v from 'valibot';
import type { CreateReleaseHandler } from '../../../Application/Catalog/CreateRelease/CreateReleaseHandler';
import { RELEASE_TITLE_MAX } from '../../../Domain/Catalog/Release';
import { RELEASE_TONES } from '../../../Domain/Catalog/ReleaseTone';
import { RELEASE_TYPES } from '../../../Domain/Catalog/ReleaseType';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { choice, day, object, title } from '../Payload';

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
