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
    readonly day: Day | null;
    readonly covers: Day | null;
    readonly from: Day | null;
}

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
            this.restore(rows, undone, now);
        }
        const after = new Map(this.posts.all().map((post) => [post.id(), post]));
        return rows.flatMap((row) => {
            const kept = after.get(row.id());
            const ofSeries = row.slot()?.seriesId() === seriesId;
            const changed =
                kept === undefined
                    ? row.isBlank() && ofSeries
                    : (ofSeries && !row.isBlank()) || ((ofSeries || !row.isBlank()) && !same(row, kept));
            return changed ? [{ ...viewOf(row), day: kept?.day().equals(row.day()) === true ? null : row.day().toString() }] : [];
        });
    }

    private restore(rows: readonly Post[], undone: readonly SeriesDay[], now: Instant): void {
        const held = new Map(rows.filter((row) => !row.isBlank()).map((row) => [row.key().toString(), row.day()]));
        const wanted = new Map(undone.map((place) => [place.key.toString(), place]));
        for (const post of this.posts.all()) {
            const key = post.key().toString();
            const place = wanted.get(key);
            const day = place?.day ?? held.get(key);
            const moved = day === undefined ? post : post.shiftedTo(day, now);
            const back = place === undefined ? moved : moved.placed(place.covers, place.from, now);
            if (back !== post) {
                this.posts.save(back);
            }
        }
    }
}
