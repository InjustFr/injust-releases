import type { PostDayView } from '../../../contract/views';
import type { PublishingSettings } from '../../Domain/Preferences/PublishingSettings';
import type { Shift } from '../../Domain/Publishing/PlanQueue';
import type { Post } from '../../Domain/Publishing/Post';
import type { PostKey } from '../../Domain/Publishing/PostKey';
import type { PostRepository } from '../../Domain/Publishing/PostRepository';
import type { Day } from '../../Domain/Shared/Day';
import type { Instant } from '../../Domain/Shared/Instant';
import type { StepVideos } from './StepVideos';

export interface DayOfPost {
    readonly key: PostKey;
    readonly day: Day;
}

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

    apply(posts: PostRepository, rows: readonly Post[], shift: Shift, now: Instant): PostDayView[] {
        const before: PostDayView[] = [];
        for (const row of rows) {
            const day = shift.days.get(row.id());
            if (day !== undefined && !day.equals(row.day())) {
                posts.save(row.shiftedTo(day, now));
                before.push({ key: row.key().toString(), day: row.day().toString() });
            }
        }
        for (const id of shift.deleted) {
            posts.remove(id);
        }
        return before;
    },

    restore(posts: PostRepository, steps: StepVideos, days: readonly DayOfPost[], now: Instant): void {
        for (const { key, day } of days) {
            const stepId = key.stepId();
            if (stepId !== null) {
                steps.change(stepId, null, { day }, now);
                continue;
            }
            const row = key.isSlot() ? posts.bySlot(key) : posts.all().find((post) => post.key().equals(key));
            if (row !== null && row !== undefined) {
                posts.save(row.shiftedTo(day, now));
            }
        }
    },
};
