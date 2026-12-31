import type { CompleteOnboardingHandler } from '../../Application/CompleteOnboarding/CompleteOnboardingHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const completeOnboardingChannel = (handler: CompleteOnboardingHandler): Channel<'complete-onboarding'> =>
    defineChannel({ name: 'complete-onboarding', schema: empty(), run: () => handler.handle() });
