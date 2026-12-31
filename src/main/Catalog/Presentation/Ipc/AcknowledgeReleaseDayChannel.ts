import type { AcknowledgeReleaseDayHandler } from '../../Application/AcknowledgeReleaseDay/AcknowledgeReleaseDayHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const acknowledgeReleaseDayChannel = (
    handler: AcknowledgeReleaseDayHandler,
    show: ShowReleaseHandler,
): Channel<'acknowledge-release-day'> =>
    defineChannel({
        name: 'acknowledge-release-day',
        schema: object({ id: id() }),
        run: (input) => {
            handler.handle({ id: idOf(input.id) });
            return show.handle(idOf(input.id));
        },
    });
