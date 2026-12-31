import { EditArtistIdentityHandler } from '../Preferences/Application/EditArtistIdentity/EditArtistIdentityHandler';
import { editArtistIdentityChannel } from '../Preferences/Presentation/Ipc/EditArtistIdentityChannel';
import { ConfigurePublishingHandler } from '../Preferences/Application/ConfigurePublishing/ConfigurePublishingHandler';
import { configurePublishingChannel } from '../Preferences/Presentation/Ipc/ConfigurePublishingChannel';
import type { BootNoticeView } from '../../contract/views';
import { ChooseAppearanceHandler } from '../Preferences/Application/ChooseAppearance/ChooseAppearanceHandler';
import { CompleteOnboardingHandler } from '../Preferences/Application/CompleteOnboarding/CompleteOnboardingHandler';
import { ChooseLanguageHandler } from '../Preferences/Application/ChooseLanguage/ChooseLanguageHandler';
import { ShowSessionHandler } from '../Preferences/Application/ShowSession/ShowSessionHandler';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { chooseAppearanceChannel } from '../Preferences/Presentation/Ipc/ChooseAppearanceChannel';
import { chooseLanguageChannel } from '../Preferences/Presentation/Ipc/ChooseLanguageChannel';
import { completeOnboardingChannel } from '../Preferences/Presentation/Ipc/CompleteOnboardingChannel';
import { showSessionChannel } from '../Preferences/Presentation/Ipc/ShowSessionChannel';
import type { Native } from '../Shared/Presentation/Native/Native';
import type { Adapters } from './Adapters';
import type { overviewHandlers } from './Overview';

export function showSessionHandler(shared: Adapters, notice: BootNoticeView | null) {
    const { preferences, config } = shared;
    return new ShowSessionHandler(preferences, config.systemLanguages, config.appVersion, () => notice);
}

export function preferencesHandlers(shared: Adapters, showSession: ShowSessionHandler) {
    const { transaction, preferences, today } = shared;
    return {
        showSession,
        chooseLanguage: new ChooseLanguageHandler(preferences, transaction, showSession),
        chooseAppearance: new ChooseAppearanceHandler(preferences, transaction, showSession),
        completeOnboarding: new CompleteOnboardingHandler(preferences, transaction, today, showSession),
        configurePublishing: new ConfigurePublishingHandler(preferences, transaction, today),
        editArtistIdentity: new EditArtistIdentityHandler(preferences, transaction),
    };
}

export function preferencesChannels(
    handlers: ReturnType<typeof preferencesHandlers> & Pick<ReturnType<typeof overviewHandlers>, 'showSettings'>,
    native: Native,
): AnyChannel[] {
    return [
        showSessionChannel(handlers.showSession),
        chooseLanguageChannel(handlers.chooseLanguage, native.menu),
        chooseAppearanceChannel(handlers.chooseAppearance, native.appearance),
        completeOnboardingChannel(handlers.completeOnboarding),
        configurePublishingChannel(handlers.configurePublishing, handlers.showSettings),
        editArtistIdentityChannel(handlers.editArtistIdentity, handlers.showSettings),
    ];
}
