import { StepKey } from '../../Planning/Template/StepKey';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export const PITCH_MIN_DAYS = 7;

export class PitchWindowClosedCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const daysToGo = context.release.daysToGo(context.today);
        const pitch = context.plan.step(StepKey.SpotifyPitch);
        if (daysToGo === null || daysToGo <= 0 || daysToGo >= PITCH_MIN_DAYS || pitch?.isOpen() !== true) {
            return [];
        }
        return [ReleaseWarnings.warning(WarningCode.PitchWindowClosed)];
    }
}
