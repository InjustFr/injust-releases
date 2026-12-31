import { Plan } from './Plan';
import type { PlanTemplate } from './Template/PlanTemplate';
import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import type { Release } from '../../Catalog/Domain/Release';

export const ReleaseLaunch = {
    start(release: Release, template: PlanTemplate, today: Day, now: Instant): Plan {
        if (release.releaseOn()?.isBefore(today) === true) {
            release.celebrate(today, now);
            return Plan.empty(release.id());
        }
        return Plan.generate(release.id(), template, now);
    },
};
