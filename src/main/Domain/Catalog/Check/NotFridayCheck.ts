import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class NotFridayCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const day = context.release.releaseOn();
        if (day === null || day.isFriday()) {
            return [];
        }
        return [ReleaseWarnings.warning(WarningCode.NotFriday, { weekday: day.isoWeekday(), day: day.toString() })];
    }
}
