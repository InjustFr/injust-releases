import type { DayString, PostView, PublishingView, ReleaseRefView } from '../../../../contract/views';
import { fridayOnOrAfter } from '../dates/days';

export type PostEntry =
    { type: 'post'; post: PostView } | { type: 'release-day'; day: DayString; releases: ReleaseRefView[]; posts: PostView[] };

export interface PostWeek {
    weekEnd: DayString;
    entries: PostEntry[];
}

export interface PostGroups {
    late: PostView[];
    missed: PostView[];
    thisWeek: PostWeek;
    nextWeek: PostWeek;
    later: PostWeek[];
    laterCount: number;
}

export type GroupSource = Pick<PublishingView, 'late' | 'missed' | 'posts' | 'weekEnd' | 'nextWeekEnd' | 'releaseDays'>;

function entriesOf(posts: readonly PostView[], releaseDays: GroupSource['releaseDays']): PostEntry[] {
    const entries: PostEntry[] = [];
    const placed = new Set<DayString>();
    const days = [...new Set([...posts.map((post) => post.day), ...releaseDays.map((entry) => entry.day)])].sort();
    for (const day of days) {
        const release = releaseDays.find((entry) => entry.day === day);
        const onDay = posts.filter((post) => post.day === day);
        if (release !== undefined && !placed.has(day)) {
            placed.add(day);
            entries.push({ type: 'release-day', day, releases: release.releases, posts: onDay });
            continue;
        }
        entries.push(...onDay.map((post): PostEntry => ({ type: 'post', post })));
    }
    return entries;
}

const postCount = (entries: readonly PostEntry[]): number =>
    entries.reduce((sum, entry) => sum + (entry.type === 'post' ? 1 : entry.posts.length), 0);

export function postGroups(view: GroupSource): PostGroups {
    const inWeek = (weekEnd: DayString) => (day: DayString) => fridayOnOrAfter(day) === weekEnd;
    const thisWeek = inWeek(view.weekEnd);
    const nextWeek = inWeek(view.nextWeekEnd);
    const week = (weekEnd: DayString): PostWeek => ({
        weekEnd,
        entries: entriesOf(
            view.posts.filter((post) => inWeek(weekEnd)(post.day)),
            view.releaseDays.filter((entry) => inWeek(weekEnd)(entry.day)),
        ),
    });
    const laterEnds = [
        ...new Set(
            [...view.posts.map((post) => post.day), ...view.releaseDays.map((entry) => entry.day)]
                .filter((day) => day > view.nextWeekEnd && !thisWeek(day) && !nextWeek(day))
                .map(fridayOnOrAfter),
        ),
    ].sort();
    const later = laterEnds.map(week);
    return {
        late: [...view.late],
        missed: [...view.missed],
        thisWeek: week(view.weekEnd),
        nextWeek: week(view.nextWeekEnd),
        later,
        laterCount: later.reduce((sum, group) => sum + postCount(group.entries), 0),
    };
}

export function entryKey(entry: PostEntry): string {
    return entry.type === 'post' ? `post:${entry.post.key}` : `day:${entry.day}`;
}

export function visiblePosts(groups: PostGroups, showMissed: boolean, showLater: boolean): PostView[] {
    const flat = (week: PostWeek): PostView[] => week.entries.flatMap((entry) => (entry.type === 'post' ? [entry.post] : entry.posts));
    return [
        ...(showMissed ? groups.missed : []),
        ...groups.late,
        ...flat(groups.thisWeek),
        ...flat(groups.nextWeek),
        ...(showLater ? groups.later.flatMap(flat) : []),
    ];
}
