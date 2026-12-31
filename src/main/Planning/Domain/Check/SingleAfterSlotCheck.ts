import { ReleaseOrder } from '../../../Catalog/Domain/ReleaseOrder';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class SingleAfterSlotCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const { plan, release } = context;
        const scheduled = ReleaseOrder.scheduled(context.singles);
        return plan.slotSteps().flatMap(({ rank, step }) => {
            const single = scheduled[rank - 1];
            const singleDay = single?.releaseOn() ?? null;
            const deadline = plan.deadlineOf(step, release.releaseOn());
            if (single === undefined || singleDay === null || deadline === null || !singleDay.isAfter(deadline)) {
                return [];
            }
            return [
                ReleaseWarnings.warning(WarningCode.SingleAfterSlot, {
                    single: single.title(),
                    singleId: single.id(),
                    deadline: deadline.toString(),
                }),
            ];
        });
    }
}
