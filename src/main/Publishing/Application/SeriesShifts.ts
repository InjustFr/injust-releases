import type { SeriesDayView } from '../../../contract/views';
import type { Post } from '../Domain/Post';
import type { PostKey } from '../Domain/PostKey';
import type { PostRepository } from '../Domain/PostRepository';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { FillPlanHandler } from './FillPlan/FillPlanHandler';

export interface SeriesDay {
    readonly key: PostKey;
    readonly day: Day;
    readonly covers: Day | null;
    readonly from: Day | null;
}

const placeOf = (post: Post): SeriesDay => ({ key: post.key(), day: post.day(), covers: post.coversDay(), from: post.episodeFrom() });

const viewOf = (post: Post): SeriesDayView => ({
    key: post.key().toString(),
    day: post.day().toString(),
    covers: post.coversDay()?.toString() ?? null,
    from: post.episodeFrom()?.toString() ?? null,
});

const same = (a: Post, b: Post): boolean => JSON.stringify(viewOf(a)) === JSON.stringify(viewOf(b));

export class SeriesShifts {
    constructor(
        private readonly posts: PostRepository,
        private readonly fill: FillPlanHandler,
    ) {}

    around(seriesId: Id<'Series'>, undone: readonly SeriesDay[] | undefined, now: Instant, change: () => void): SeriesDayView[] {
        const rows = this.posts.all();
        change();
        this.fill.handle();
        if (undone !== undefined) {
            this.restore([...rows.filter((row) => !row.isBlank()).map(placeOf), ...undone], now);
        }
        const offSlot = (row: Post): boolean => {
            const slot = row.slot();
            return slot?.seriesId() === seriesId && (row.coversDay() ?? slot.episodeDay())?.equals(row.day()) === false;
        };
        const after = new Map(this.posts.all().map((post) => [post.id(), post]));
        return rows
            .filter((row) => {
                const kept = after.get(row.id());
                if (row.isBlank()) {
                    return offSlot(row) && (kept === undefined || !same(row, kept));
                }
                return kept !== undefined && !same(row, kept);
            })
            .map(viewOf);
    }

    private restore(places: readonly SeriesDay[], now: Instant): void {
        const wanted = new Map(places.map((place) => [place.key.toString(), place]));
        for (const post of this.posts.all()) {
            const place = wanted.get(post.key().toString());
            if (place === undefined) {
                continue;
            }
            const back = post.shiftedTo(place.day, now).placed(place.covers, place.from, now);
            if (back !== post) {
                this.posts.save(back);
            }
        }
    }
}
