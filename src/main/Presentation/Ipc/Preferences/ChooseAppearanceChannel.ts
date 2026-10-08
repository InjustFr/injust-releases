import type { ChooseAppearanceHandler } from '../../../Application/Preferences/ChooseAppearance/ChooseAppearanceHandler';
import { APPEARANCES } from '../../../Domain/Preferences/Appearance';
import type { AppearanceControl } from '../../Native/AppearanceControl';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, object } from '../Payload';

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
