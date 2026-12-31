import { ReleaseOrder } from '../../../Catalog/Domain/ReleaseOrder';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export const LEAD_SINGLE_MIN_DAYS = 42;

export class SingleTooCloseCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const day = context.release.releaseOn();
        const lead = ReleaseOrder.scheduled(context.singles)[0];
        const leadDay = lead?.releaseOn() ?? null;
        if (day === null || lead === undefined || leadDay === null) {
            return [];
        }
        const days = leadDay.daysUntil(day);
        return days < LEAD_SINGLE_MIN_DAYS
            ? [ReleaseWarnings.warning(WarningCode.SingleTooClose, { single: lead.title(), singleId: lead.id(), days })]
            : [];
    }
}
