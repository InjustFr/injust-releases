import { StepKey } from '../../Planning/Template/StepKey';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export const UPLOAD_MIN_DAYS = 21;

export class UploadTooLateCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const daysToGo = context.release.daysToGo(context.today);
        const upload = context.plan.step(StepKey.DistributionSubmitted);
        if (daysToGo === null || daysToGo <= 0 || daysToGo >= UPLOAD_MIN_DAYS || upload?.isOpen() !== true) {
            return [];
        }
        return [ReleaseWarnings.warning(WarningCode.UploadTooLate)];
    }
}
