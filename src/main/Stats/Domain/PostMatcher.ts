import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { MatchPost, StatMatchContext } from './StatMatchContext';
import { TitleKey } from './TitleKey';

export interface PostRow {
    readonly externalKey: string;
    readonly day: Day | null;
    readonly publishedAt: string | null;
    readonly label: string | null;
    readonly order: number;
}

export type PostTarget = { type: 'post'; post: MatchPost } | { type: 'song'; songId: Id<'Song'> } | { type: 'none' };

const TIMED = 16;

const eligible = (post: MatchPost, today: Day): boolean =>
    post.status === WorkStatus.Done ||
    post.status === WorkStatus.InProgress ||
    (post.status === WorkStatus.Todo && post.day.isBefore(today));

const compareRows = (a: PostRow, b: PostRow): number =>
    (a.day?.epochDays() ?? 0) - (b.day?.epochDays() ?? 0) || (a.publishedAt ?? '').localeCompare(b.publishedAt ?? '') || a.order - b.order;

export const PostMatcher = {
    namedSongs(label: string | null, context: StatMatchContext): Id<'Song'>[] {
        if (label === null) {
            return [];
        }
        return context.songs.filter((song) => TitleKey.names(label, song.title)).map((song) => song.id);
    },

    match(
        rows: readonly PostRow[],
        context: StatMatchContext,
        enabled: boolean,
        claimed: ReadonlyMap<string, string>,
        previous: ReadonlyMap<string, string>,
    ): PostTarget[] {
        const taken = new Map(claimed);
        const posts = enabled ? context.posts.filter((post) => eligible(post, context.today)) : [];
        const byKey = new Map(posts.map((post) => [post.key, post]));
        const results: (MatchPost | null)[] = rows.map(() => null);
        const named = rows.map((row) => new Set(PostMatcher.namedSongs(row.label, context)));
        const free = (post: MatchPost, row: PostRow): boolean => {
            const owner = taken.get(post.key);
            return owner === undefined || owner === row.externalKey;
        };
        const assign = (index: number, post: MatchPost): void => {
            const row = rows[index];
            if (row !== undefined) {
                results[index] = post;
                taken.set(post.key, row.externalKey);
            }
        };
        const pool = (index: number, sameDayOnly: boolean): MatchPost[] => {
            const row = rows[index];
            const day = row?.day ?? null;
            if (row === undefined || day === null) {
                return [];
            }
            const songs = named[index] ?? new Set<Id<'Song'>>();
            const near = posts.filter(
                (post) =>
                    Math.abs(day.daysUntil(post.day)) <= 1 &&
                    free(post, row) &&
                    (songs.size === 0 || (post.songId !== null && songs.has(post.songId))),
            );
            const same = near.filter((post) => post.day.equals(day));
            return (same.length > 0 || sameDayOnly ? same : near).sort((a, b) => a.order - b.order);
        };
        const order = rows
            .map((row, index) => ({ row, index }))
            .sort((a, b) => compareRows(a.row, b.row))
            .map((entry) => entry.index);
        const open = (): number[] => order.filter((index) => results[index] === null);

        for (const index of order) {
            const row = rows[index];
            const kept = row === undefined ? undefined : byKey.get(previous.get(row.externalKey) ?? '');
            if (row !== undefined && kept !== undefined && free(kept, row)) {
                assign(index, kept);
            }
        }
        for (const sameDayOnly of [true, false]) {
            let progress = true;
            while (progress) {
                progress = false;
                for (const index of open()) {
                    const candidates = pool(index, sameDayOnly);
                    const [only] = candidates;
                    if (candidates.length === 1 && only !== undefined) {
                        assign(index, only);
                        progress = true;
                    }
                }
            }
            const groups = new Map<number, number[]>();
            for (const index of open()) {
                const day = rows[index]?.day;
                if (day !== undefined && day !== null && pool(index, sameDayOnly).length > 1) {
                    groups.set(day.epochDays(), [...(groups.get(day.epochDays()) ?? []), index]);
                }
            }
            for (const members of groups.values()) {
                const pools = new Map(members.map((index) => [index, pool(index, sameDayOnly)]));
                const shared = [...new Map([...pools.values()].flat().map((post) => [post.key, post])).values()].sort(
                    (a, b) => a.order - b.order,
                );
                const timed = members.every((index) => (rows[index]?.publishedAt ?? '').length === TIMED);
                if (!timed && shared.length !== members.length) {
                    continue;
                }
                members.forEach((index, position) => {
                    const post = shared[position];
                    const row = rows[index];
                    if (post !== undefined && row !== undefined && (pools.get(index) ?? []).includes(post) && free(post, row)) {
                        assign(index, post);
                    }
                });
            }
        }
        return rows.map((_, index) => {
            const post = results[index];
            if (post !== null && post !== undefined) {
                return { type: 'post', post };
            }
            const songs = [...(named[index] ?? [])];
            const [song] = songs;
            return songs.length === 1 && song !== undefined ? { type: 'song', songId: song } : { type: 'none' };
        });
    },
};
