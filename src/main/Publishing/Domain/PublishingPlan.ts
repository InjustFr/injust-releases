import type { Release } from '../../Catalog/Domain/Release';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Footage } from './Footage';
import type { PlannedPost } from './PlannedPost';
import type { PostKey } from './PostKey';
import type { PromotionPhase } from './PromotionPhase';
import type { PromotionTimeline } from './PromotionTimeline';
import type { Rotation } from './Rotation';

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
        readonly facts: PublishingPlanFacts,
    ) {
        this.byKey = new Map(posts.map((post) => [post.key.toString(), post]));
    }

    post(key: PostKey): PlannedPost | null {
        return this.byKey.get(key.toString()) ?? null;
    }

    episodeOf(key: PostKey): number | null {
        return this.post(key)?.episode ?? null;
    }

    between(from: Day, until: Day): PlannedPost[] {
        return this.posts.filter((post) => !post.day.isBefore(from) && !post.day.isAfter(until));
    }

    rotationSong(rotation: Rotation, key: PostKey, day: Day): Id<'Song'> | null {
        for (const post of this.posts) {
            if (post.songId !== null && !post.day.isAfter(day) && post.key.toString() !== key.toString()) {
                rotation.record(post.day, post.songId);
            }
        }
        return rotation.choose(day);
    }

    timelineOf(songId: Id<'Song'>): PromotionTimeline | null {
        return this.facts.timelines.get(songId) ?? null;
    }

    isActive(songId: Id<'Song'>, day: Day): boolean {
        return this.timelineOf(songId)?.isActive(day) === true;
    }
}
