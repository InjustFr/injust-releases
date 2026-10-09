import type { Release } from '../Catalog/Release';
import { ReleaseType } from '../Catalog/ReleaseType';
import type { Plan } from '../Planning/Plan';
import type { PublishingSettings } from '../Preferences/PublishingSettings';
import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import { PostKey, type WeekOffset } from './PostKey';
import { PostKind } from './PostKind';
import { MAX_WEEK_POSTS_PER_DAY, QUIET_AFTER, QUIET_BEFORE } from './PublishingConstants';
import { WeekMoment } from './WeekMoment';

export interface WeekPost {
    readonly key: PostKey;
    readonly release: Release;
    readonly day: Day;
    readonly offset: WeekOffset;
    readonly n: number;
    readonly moment: WeekMoment;
    readonly songId: Id<'Song'>;
    readonly kind: PostKind;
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
        const add = (offset: WeekOffset, n: number, moment: WeekMoment, songId: Id<'Song'>, kind: PostKind): void => {
            posts.push({
                key: PostKey.week(release.id(), offset, n),
                release,
                day: releaseOn.plus(offset),
                offset,
                n,
                moment,
                songId,
                kind,
            });
        };
        for (let n = 0; n < settings.dayBefore; n += 1) {
            add(-1, n, WeekMoment.Eve, n === 0 ? focus : next(n), n === 0 ? PostKind.Countdown : PostKind.TeaserSnippet);
        }
        const middle = single ? PostKind.SongStory : PostKind.TracklistMontage;
        const day: [WeekMoment, Id<'Song'>, PostKind][] = [[WeekMoment.Morning, focus, PostKind.OutNow]];
        if (settings.releaseDay === 3) {
            day.push([WeekMoment.Midday, focus, middle]);
        }
        if (settings.releaseDay >= 2) {
            day.push([WeekMoment.Evening, next(1), PostKind.Performance]);
        }
        if (settings.releaseDay >= 1) {
            for (const [moment, songId, kind] of day) {
                add(0, MOMENT_N[moment] ?? 0, moment, songId, kind);
            }
        }
        for (let n = 0; n < settings.dayAfter; n += 1) {
            add(1, n, WeekMoment.DayAfter, next(2 + n), n === 0 ? PostKind.LyricClip : PostKind.SongStory);
        }
        return posts;
    },

    quietDays(release: Release): Day[] {
        const releaseOn = release.releaseOn();
        if (releaseOn === null) {
            return [];
        }
        return Array.from({ length: QUIET_BEFORE + QUIET_AFTER + 1 }, (_, index) => releaseOn.plus(index - QUIET_BEFORE));
    },

    isQuietFor(release: Release, day: Day): boolean {
        const releaseOn = release.releaseOn();
        if (releaseOn === null) {
            return false;
        }
        const offset = releaseOn.daysUntil(day);
        return offset >= -QUIET_BEFORE && offset <= QUIET_AFTER;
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
