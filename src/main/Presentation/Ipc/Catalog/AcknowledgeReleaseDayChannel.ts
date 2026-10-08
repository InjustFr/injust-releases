import type { AcknowledgeReleaseDayHandler } from '../../../Application/Catalog/AcknowledgeReleaseDay/AcknowledgeReleaseDayHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const acknowledgeReleaseDayChannel = (handler: AcknowledgeReleaseDayHandler): Channel<'acknowledge-release-day'> =>
    defineChannel({
        name: 'acknowledge-release-day',
        schema: object({ id: id() }),
        run: (input) => handler.handle({ id: idOf(input.id) }),
    });
