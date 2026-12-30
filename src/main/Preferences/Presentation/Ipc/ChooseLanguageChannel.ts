import * as v from 'valibot';
import type { ChooseLanguageHandler } from '../../Application/ChooseLanguage/ChooseLanguageHandler';
import { LANGUAGES } from '../../Domain/Language';
import type { MenuControl } from '../../../Shared/Presentation/Native/MenuControl';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseLanguageChannel = (handler: ChooseLanguageHandler, menu: MenuControl): Channel<'choose-language'> =>
    defineChannel({
        name: 'choose-language',
        schema: object({ language: v.nullable(choice(LANGUAGES)) }),
        run: (input) => {
            const session = handler.handle(input.language);
            menu.rebuild(session.language);
            return session;
        },
    });
