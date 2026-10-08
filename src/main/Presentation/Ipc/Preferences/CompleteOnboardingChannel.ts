import type { CompleteOnboardingHandler } from '../../../Application/Preferences/CompleteOnboarding/CompleteOnboardingHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const completeOnboardingChannel = (handler: CompleteOnboardingHandler): Channel<'complete-onboarding'> =>
    defineChannel({ name: 'complete-onboarding', schema: empty(), run: () => handler.handle() });
