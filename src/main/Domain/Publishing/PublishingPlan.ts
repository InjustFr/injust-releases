import type { Release } from '../Catalog/Release';
import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Footage } from './Footage';
import type { PlannedPost } from './PlannedPost';
import type { PostKey } from './PostKey';
import type { PromotionPhase } from './PromotionPhase';
import type { PromotionTimeline } from './PromotionTimeline';

export interface PublishingPlanFacts {
    readonly footage: Footage;
    readonly timelines: ReadonlyMap<string, PromotionTimeline>;
    readonly releasesOf: (songId: Id<'Song'>) => readonly Release[];
    readonly phaseOf: (songId: Id<'Song'>, day: Day) => PromotionPhase;
    readonly focusOf: (release: Release) => Id<'Song'> | null;
    readonly weekReleases: readonly Release[];
}

export class PublishingPlan {
    private readonly byKey: ReadonlyMap<string, PlannedPost>;

    constructor(
        readonly posts: readonly PlannedPost[],
        private readonly generatedSlots: ReadonlyMap<string, Day>,
        readonly facts: PublishingPlanFacts,
        private readonly known: ReadonlySet<string> = new Set(),
    ) {
        this.byKey = new Map(posts.map((post) => [post.key.toString(), post]));
    }

    post(key: PostKey): PlannedPost | null {
        return this.byKey.get(key.toString()) ?? null;
    }

    episodeOf(key: PostKey): number | null {
        return this.post(key)?.episode ?? null;
    }

    knows(key: PostKey): boolean {
        return this.known.has(key.toString()) || this.byKey.has(key.toString());
    }

    generated(key: PostKey): boolean {
        return this.generatedSlots.has(key.toString());
    }

    slotDay(key: PostKey): Day | null {
        return this.generatedSlots.get(key.toString()) ?? null;
    }

    between(from: Day, until: Day): PlannedPost[] {
        return this.posts.filter((post) => !post.day.isBefore(from) && !post.day.isAfter(until));
    }

    timelineOf(songId: Id<'Song'>): PromotionTimeline | null {
        return this.facts.timelines.get(songId) ?? null;
    }

    isActive(songId: Id<'Song'>, day: Day): boolean {
        return this.timelineOf(songId)?.isActive(day) === true;
    }
}
