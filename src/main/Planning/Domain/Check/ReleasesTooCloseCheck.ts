import { ReleaseOrder } from '../../../Catalog/Domain/ReleaseOrder';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export const RELEASE_GAP_MIN_DAYS = 28;

export class ReleasesTooCloseCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const { release, today } = context;
        const day = release.releaseOn();
        if (day === null || release.isOut(today)) {
            return [];
        }
        return ReleaseOrder.scheduled(context.others).flatMap((other) => {
            const otherDay = other.releaseOn();
            if (otherDay === null || other.id() === release.id() || other.isOut(today) || otherDay.isAfter(day)) {
                return [];
            }
            const days = otherDay.daysUntil(day);
            return days < RELEASE_GAP_MIN_DAYS
                ? [ReleaseWarnings.warning(WarningCode.ReleasesTooClose, { first: other.title(), second: release.title(), days })]
                : [];
        });
    }
}
