import type { PostDayView, PostStateView } from '../../../contract/views';
import type { ClipRepository } from '../Domain/ClipRepository';
import type { PublishingSettings } from '../../Preferences/Domain/PublishingSettings';
import type { Shift } from '../Domain/PlanQueue';
import type { Post } from '../Domain/Post';
import type { PostKey } from '../Domain/PostKey';
import type { PostRepository } from '../Domain/PostRepository';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { StepVideos } from './StepVideos';

export interface PostState {
    readonly day: Day;
    readonly status: WorkStatus;
}

export interface DayOfPost {
    readonly key: PostKey;
    readonly day: Day;
    readonly left: PostState;
    readonly blankAsOf: Instant | null;
}

const rowOf = (posts: PostRepository, key: PostKey): Post | null =>
    key.isSlot() ? posts.bySlot(key) : (posts.all().find((post) => post.key().equals(key)) ?? null);

const matches = (current: { day: Day | null; status: WorkStatus }, left: PostState): boolean =>
    current.day?.equals(left.day) === true && current.status === left.status;

export const PostShifts = {
    nextOnGrid(settings: PublishingSettings): (day: Day) => Day {
        return (day) => {
            let next = day.plus(1);
            while (!settings.onGrid(next)) {
                next = next.plus(1);
            }
            return next;
        };
    },

    apply(posts: PostRepository, rows: readonly Post[], shift: Shift, now: Instant): void {
        for (const row of rows) {
            const day = shift.days.get(row.id());
            if (day !== undefined && !day.equals(row.day())) {
                posts.save(row.shiftedTo(day, now));
            }
        }
        for (const id of shift.deleted) {
            posts.remove(id);
        }
    },

    state(post: Post): PostStateView {
        return { day: post.day().toString(), status: post.status() };
    },

    view(before: Post, after: Post, blankAsOf: Instant | null): PostDayView {
        return {
            key: before.key().toString(),
            day: before.day().toString(),
            left: PostShifts.state(after),
            blankAsOf: blankAsOf?.toString() ?? null,
        };
    },

    stepView(steps: StepVideos, key: PostKey, stepId: Id<'PlanStep'>, before: Day, moved: Day): PostDayView {
        const state = steps.state(stepId);
        return {
            key: key.toString(),
            day: before.toString(),
            left: { day: (state.day ?? moved).toString(), status: state.status },
            blankAsOf: null,
        };
    },

    changed(posts: PostRepository, rows: readonly Post[]): PostDayView[] {
        const after = new Map(posts.all().map((post) => [post.id(), post]));
        return rows.flatMap((row) => {
            const post = after.get(row.id());
            return post === undefined || post.day().equals(row.day()) ? [] : [PostShifts.view(row, post, null)];
        });
    },

    isAsLeft(posts: PostRepository, steps: StepVideos, key: PostKey, left: PostState): boolean {
        const stepId = key.stepId();
        if (stepId !== null) {
            return matches(steps.state(stepId), left);
        }
        const row = rowOf(posts, key);
        return row !== null && matches({ day: row.day(), status: row.status() }, left);
    },

    restore(posts: PostRepository, steps: StepVideos, clips: ClipRepository, days: readonly DayOfPost[], now: Instant): void {
        const latest = new Map(days.map((entry) => [entry.key.toString(), entry]));
        for (const { key, day, left, blankAsOf } of latest.values()) {
            if (!PostShifts.isAsLeft(posts, steps, key, left)) {
                continue;
            }
            const stepId = key.stepId();
            if (stepId !== null) {
                steps.change(stepId, null, { day }, now);
                continue;
            }
            const row = rowOf(posts, key);
            if (row !== null) {
                const untouched = blankAsOf?.equals(row.updatedAt()) === true && clips.byPostKey(key).length === 0;
                posts.save(untouched ? row.blankedOn(day, now) : row.shiftedTo(day, now));
            }
        }
    },
};
