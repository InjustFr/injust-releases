import type { Release } from '../../Catalog/Domain/Release';
import type { Day } from '../../Shared/Domain/Day';
import { PromotionPhase } from './PromotionPhase';
import { FRESH_UNTIL, SETTLING_UNTIL, WEIGHTS } from './PublishingConstants';

export const PromotionPhases = {
    latestOut(releases: readonly Release[], day: Day): Day | null {
        let latest: Day | null = null;
        for (const release of releases) {
            const releaseOn = release.releaseOn();
            if (releaseOn !== null && !releaseOn.isAfter(day) && (latest === null || releaseOn.isAfter(latest))) {
                latest = releaseOn;
            }
        }
        return latest;
    },

    phaseOf(releases: readonly Release[], day: Day): PromotionPhase {
        const latest = PromotionPhases.latestOut(releases, day);
        if (latest === null) {
            return PromotionPhase.Pre;
        }
        const since = latest.daysUntil(day);
        return since <= FRESH_UNTIL ? PromotionPhase.Fresh : since <= SETTLING_UNTIL ? PromotionPhase.Settling : PromotionPhase.Catalogue;
    },

    weightOf(phase: PromotionPhase): number {
        return WEIGHTS[phase];
    },
};
