import type { ChooseAppearanceHandler } from '../../Application/ChooseAppearance/ChooseAppearanceHandler';
import { APPEARANCES } from '../../Domain/Appearance';
import type { AppearanceControl } from '../../../Shared/Presentation/Native/AppearanceControl';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseAppearanceChannel = (handler: ChooseAppearanceHandler, appearance: AppearanceControl): Channel<'choose-appearance'> =>
    defineChannel({
        name: 'choose-appearance',
        schema: object({ appearance: choice(APPEARANCES) }),
        run: (input) => {
            const session = handler.handle(input.appearance);
            appearance.apply(session.appearance);
            return session;
        },
    });
