import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseType } from '../../Catalog/Domain/ReleaseType';
import type { Plan } from '../../Planning/Domain/Plan';
import type { PublishingSettings } from '../../Preferences/Domain/PublishingSettings';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { PostKey, type WeekOffset } from './PostKey';
import { MAX_WEEK_POSTS_PER_DAY } from './PublishingConstants';
import { WeekMoment } from './WeekMoment';

export interface WeekPost {
    readonly key: PostKey;
    readonly release: Release;
    readonly day: Day;
    readonly offset: WeekOffset;
    readonly n: number;
    readonly moment: WeekMoment;
    readonly songId: Id<'Song'>;
}

const MOMENT_N: Readonly<Record<string, number>> = { [WeekMoment.Morning]: 0, [WeekMoment.Midday]: 1, [WeekMoment.Evening]: 2 };

function compareOn(day: Day): (a: WeekPost, b: WeekPost) => number {
    const rank = (post: WeekPost): number => (post.release.releaseOn()?.equals(day) === true ? 0 : 1);
    const d = (post: WeekPost): number => post.release.releaseOn()?.epochDays() ?? 0;
    return (a, b) =>
        rank(a) - rank(b) ||
        d(b) - d(a) ||
        a.release.createdAt().epochMs() - b.release.createdAt().epochMs() ||
        (a.release.id() < b.release.id() ? -1 : a.release.id() > b.release.id() ? 1 : 0) ||
        a.n - b.n;
}

export const ReleaseWeek = {
    hasWeek(release: Release, plan: Plan, settings: PublishingSettings): boolean {
        return release.releaseOn() !== null && plan.steps().length > 0 && release.tracks().length > 0 && settings.weekPosts() > 0;
    },

    newSongs(release: Release, releases: readonly Release[]): Id<'Song'>[] {
        const releaseOn = release.releaseOn();
        const earlier = releases.filter((other) => {
            const otherOn = other.releaseOn();
            return other.id() !== release.id() && otherOn !== null && (releaseOn === null || otherOn.isBefore(releaseOn));
        });
        const songs = release.songIds();
        const fresh = songs.filter((songId) => !earlier.some((other) => other.hasSong(songId)));
        return fresh.length > 0 ? fresh : songs;
    },

    focusOf(release: Release, releases: readonly Release[]): Id<'Song'> | null {
        return ReleaseWeek.newSongs(release, releases)[0] ?? null;
    },

    postsOf(release: Release, newSongs: readonly Id<'Song'>[], settings: PublishingSettings): WeekPost[] {
        const releaseOn = release.releaseOn();
        const focus = newSongs[0];
        if (releaseOn === null || focus === undefined) {
            return [];
        }
        const single = release.type() === ReleaseType.Single;
        const next = (k: number): Id<'Song'> => (single ? focus : (newSongs[k % newSongs.length] ?? focus));
        const posts: WeekPost[] = [];
        const add = (offset: WeekOffset, n: number, moment: WeekMoment, songId: Id<'Song'>): void => {
            posts.push({
                key: PostKey.week(release.id(), offset, n),
                release,
                day: releaseOn.plus(offset),
                offset,
                n,
                moment,
                songId,
            });
        };
        for (let n = 0; n < settings.dayBefore; n += 1) {
            add(-1, n, WeekMoment.Eve, n === 0 ? focus : next(n));
        }
        const day: [WeekMoment, Id<'Song'>][] = [[WeekMoment.Morning, focus]];
        if (settings.releaseDay === 3) {
            day.push([WeekMoment.Midday, focus]);
        }
        if (settings.releaseDay >= 2) {
            day.push([WeekMoment.Evening, next(1)]);
        }
        if (settings.releaseDay >= 1) {
            for (const [moment, songId] of day) {
                add(0, MOMENT_N[moment] ?? 0, moment, songId);
            }
        }
        for (let n = 0; n < settings.dayAfter; n += 1) {
            add(1, n, WeekMoment.DayAfter, next(2 + n));
        }
        return posts;
    },

    postDays(release: Release, settings: PublishingSettings): Day[] {
        const releaseOn = release.releaseOn();
        if (releaseOn === null) {
            return [];
        }
        const counts: [WeekOffset, number][] = [
            [-1, settings.dayBefore],
            [0, settings.releaseDay],
            [1, settings.dayAfter],
        ];
        return counts.filter(([, count]) => count > 0).map(([offset]) => releaseOn.plus(offset));
    },

    hasPostsOn(release: Release, day: Day, settings: PublishingSettings): boolean {
        return ReleaseWeek.postDays(release, settings).some((postDay) => postDay.equals(day));
    },

    kept(posts: readonly WeekPost[]): WeekPost[] {
        const byDay = new Map<number, WeekPost[]>();
        for (const post of posts) {
            const list = byDay.get(post.day.epochDays()) ?? [];
            list.push(post);
            byDay.set(post.day.epochDays(), list);
        }
        return [...byDay.values()].flatMap((list) => {
            const day = list[0]?.day;
            return day === undefined ? [] : [...list].sort(compareOn(day)).slice(0, MAX_WEEK_POSTS_PER_DAY);
        });
    },
};
