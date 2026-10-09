import type { DayString, PostView, ReleaseRefView } from '../../../contract/views';
import { daysBetween, relativeDay, type Relative } from '../dates/days';

export type PostTail =
    | { key: 'publishing.row.dayBefore' }
    | { key: 'publishing.row.dayAfter' }
    | { key: 'publishing.row.step' }
    | { key: 'publishing.row.movedFrom'; day: DayString }
    | { key: 'publishing.row.outOfPlan' };

export type PostState = 'open' | 'in_progress' | 'done' | 'skipped' | 'missed' | 'late';

export type PostWhen =
    | { kind: 'moment'; moment: NonNullable<PostView['moment']> }
    | { kind: 'missed' }
    | { kind: 'published'; day: DayString }
    | { kind: 'late'; days: number }
    | { kind: 'relative'; relative: Relative };

export interface PostFootage {
    key: 'publishing.row.footageVideo' | 'publishing.row.footagePost';
    day: DayString;
}

export function postRelease(post: PostView): ReleaseRefView | null {
    return post.origin === 'week' || post.origin === 'step' ? post.release : null;
}

export function postTails(post: PostView): PostTail[] {
    const tails: PostTail[] = [];
    if (post.origin === 'week' && post.moment === 'eve') {
        tails.push({ key: 'publishing.row.dayBefore' });
    }
    if (post.origin === 'week' && post.moment === 'day_after') {
        tails.push({ key: 'publishing.row.dayAfter' });
    }
    if (post.origin === 'step') {
        tails.push({ key: 'publishing.row.step' });
    }
    if (post.moved && post.plannedDay !== null) {
        tails.push({ key: 'publishing.row.movedFrom', day: post.plannedDay });
    }
    if (post.outOfPlan) {
        tails.push({ key: 'publishing.row.outOfPlan' });
    }
    return tails;
}

export function postFootage(post: PostView): PostFootage | null {
    const footage = post.footage;
    if (footage === null || post.status === 'done' || post.status === 'skipped') {
        return null;
    }
    if (footage.source === 'video_shoot') {
        return { key: 'publishing.row.footageVideo', day: footage.from };
    }
    if (footage.source === 'post_release_shoot') {
        return { key: 'publishing.row.footagePost', day: footage.from };
    }
    return null;
}

export function postState(post: PostView): PostState {
    if (post.status === 'done' || post.status === 'skipped' || post.status === 'in_progress') {
        return post.status;
    }
    if (post.late) {
        return 'late';
    }
    return post.missed ? 'missed' : 'open';
}

export function postWhen(post: PostView, today: DayString, doneOn: DayString | null, onReleaseDay: boolean): PostWhen {
    if (post.status === 'done' && doneOn !== null && doneOn !== post.day) {
        return { kind: 'published', day: doneOn };
    }
    if (onReleaseDay && post.moment !== null) {
        return { kind: 'moment', moment: post.moment };
    }
    const state = postState(post);
    if (state === 'missed') {
        return { kind: 'missed' };
    }
    if (state === 'late') {
        return { kind: 'late', days: Math.max(1, daysBetween(post.day, today)) };
    }
    return { kind: 'relative', relative: relativeDay(post.day, today, false) };
}

export function isPostingStep(post: PostView): boolean {
    return post.origin === 'step';
}
