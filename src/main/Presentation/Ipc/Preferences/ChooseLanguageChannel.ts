import * as v from 'valibot';
import type { ChooseLanguageHandler } from '../../../Application/Preferences/ChooseLanguage/ChooseLanguageHandler';
import { LANGUAGES } from '../../../Domain/Preferences/Language';
import type { MenuControl } from '../../Native/MenuControl';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, object } from '../Payload';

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
