import type { Release } from '../../Catalog/Domain/Release';
import type { Plan } from '../../Planning/Domain/Plan';
import { StepKey } from '../../Planning/Domain/Template/StepKey';
import type { Day } from '../../Shared/Domain/Day';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { CampaignStart } from './PromotionTimeline';
import { CAMPAIGN_FALLBACK } from './PublishingConstants';
import { StepPosts } from './StepPosts';

export type PlanOf = (release: Release) => Plan;

export const Campaigns = {
    startOf(release: Release, plan: Plan, zone: string): Day | null {
        const releaseOn = release.releaseOn();
        if (releaseOn === null || plan.steps().length === 0) {
            return null;
        }
        for (const key of [StepKey.CoverReveal, StepKey.PresaveLive]) {
            const step = plan.step(key);
            if (step !== null && step.status() !== WorkStatus.Skipped) {
                return StepPosts.dayOf(step, releaseOn, zone);
            }
        }
        return releaseOn.plus(CAMPAIGN_FALLBACK);
    },

    startsOf(releases: readonly Release[], planOf: PlanOf, zone: string): CampaignStart[] {
        return releases.flatMap((release) => {
            const day = Campaigns.startOf(release, planOf(release), zone);
            return day === null ? [] : [{ day, release }];
        });
    },
};
