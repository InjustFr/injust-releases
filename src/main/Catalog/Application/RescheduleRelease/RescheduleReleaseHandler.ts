import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import { SingleSchedule } from '../../Domain/SingleSchedule';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { RescheduleRelease } from './RescheduleRelease';

export class RescheduleReleaseHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: RescheduleRelease): Promise<ReleaseDetailView> {
        const today = this.today.date();
        const now = this.today.now();
        const day = command.releaseOn;
        this.transaction.run(() => {
            const release = this.releases.get(command.id);
            const parentId = release.parentId();
            const parent = parentId === null ? null : this.releases.get(parentId);
            const parentDay = parent?.releaseOn() ?? null;
            if (parent !== null && parentDay !== null && day !== null) {
                SingleSchedule.ensureBefore({ title: release.title(), day }, { title: parent.title(), day: parentDay });
            }
            const children = this.releases.childrenOf(release.id());
            const previous = release.releaseOn();
            if (command.shiftSingles && previous !== null && day !== null && !previous.equals(day)) {
                SingleSchedule.shift(children, previous.daysUntil(day), today, now);
            }
            if (day !== null) {
                for (const child of children) {
                    const childDay = child.releaseOn();
                    if (childDay !== null) {
                        SingleSchedule.ensureBefore({ title: child.title(), day: childDay }, { title: release.title(), day });
                    }
                }
            }
            release.reschedule(day, today, now);
            this.releases.save(release);
            for (const child of children) {
                this.releases.save(child);
            }
        });
        return this.show.handle(command.id);
    }
}
