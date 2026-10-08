import { Plan } from '../Planning/Plan';
import type { PlanTemplate } from '../Planning/Template/PlanTemplate';
import type { Day } from '../Shared/Day';
import type { Instant } from '../Shared/Instant';
import type { Release } from './Release';

export const ReleaseLaunch = {
    start(release: Release, template: PlanTemplate, today: Day, now: Instant): Plan {
        if (release.releaseOn()?.isBefore(today) === true) {
            release.celebrate(today, now);
            return Plan.empty(release.id());
        }
        return Plan.generate(release.id(), template, now);
    },
};
