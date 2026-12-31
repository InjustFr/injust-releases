import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { PostMatcher, type PostRow } from './PostMatcher';
import { SongMatcher } from './SongMatcher';
import { StatAliases, type StatAlias } from './StatAlias';
import { StatGrain } from './StatGrain';
import { StatMatch } from './StatMatch';
import type { StatMatchContext } from './StatMatchContext';
import type { SongHint } from './StatRecord';
import type { RowMatch } from './StatRow';
import type { StatSource } from './StatSource';

export interface MatchableRow {
    readonly source: StatSource;
    readonly grain: StatGrain;
    readonly externalKey: string;
    readonly day: Day | null;
    readonly publishedAt: string | null;
    readonly label: string | null;
    readonly isVideo: boolean;
    readonly songHint: SongHint | null;
    readonly songId: Id<'Song'> | null;
}

export interface MatchState {
    readonly aliases: ReadonlyMap<string, StatAlias>;
    readonly claims: ReadonlyMap<StatSource, ReadonlyMap<string, string>>;
    readonly previous: ReadonlyMap<string, string>;
}

const NONE: RowMatch = { match: StatMatch.None, songId: null, postKey: null };

export const StatMatcher = {
    matchAll(rows: readonly MatchableRow[], context: StatMatchContext, state: MatchState): RowMatch[] {
        const posts = new Map(context.posts.map((post) => [post.key, post]));
        const songs = new Set(context.songs.map((song) => song.id));
        const results: RowMatch[] = rows.map(() => NONE);
        const social = new Map<StatSource, { index: number; row: PostRow }[]>();
        const claims = new Map<StatSource, Map<string, string>>([...state.claims].map(([source, claimed]) => [source, new Map(claimed)]));
        const claimsOf = (source: StatSource): Map<string, string> => {
            let claimed = claims.get(source);
            if (claimed === undefined) {
                claimed = new Map();
                claims.set(source, claimed);
            }
            return claimed;
        };

        rows.forEach((row, index) => {
            if (row.grain === StatGrain.ArtistDay) {
                results[index] = { match: StatMatch.Auto, songId: null, postKey: null };
                return;
            }
            if (row.grain === StatGrain.SongDay) {
                results[index] = row.songId === null ? NONE : { match: StatMatch.Manual, songId: row.songId, postKey: null };
                return;
            }
            const alias = state.aliases.get(StatAliases.keyOf(row.source, row.externalKey));
            if (alias?.target.type === 'ignore') {
                results[index] = { match: StatMatch.Ignored, songId: null, postKey: null };
                return;
            }
            if (alias?.target.type === 'song' && songs.has(alias.target.songId)) {
                results[index] = { match: StatMatch.Alias, songId: alias.target.songId, postKey: null };
                return;
            }
            if (row.grain === StatGrain.Post && !row.isVideo) {
                results[index] = { match: StatMatch.NotVideo, songId: null, postKey: null };
                return;
            }
            const aliased = alias?.target.type === 'post' ? posts.get(alias.target.key) : undefined;
            if (aliased !== undefined) {
                results[index] = { match: StatMatch.Alias, songId: aliased.songId, postKey: aliased.key };
                claimsOf(row.source).set(aliased.key, row.externalKey);
                return;
            }
            if (row.grain === StatGrain.SongPeriod) {
                const found = row.songHint === null ? null : SongMatcher.match(row.songHint, context.songs).songId;
                results[index] = found === null ? NONE : { match: StatMatch.Auto, songId: found, postKey: null };
                return;
            }
            social.set(row.source, [
                ...(social.get(row.source) ?? []),
                {
                    index,
                    row: { externalKey: row.externalKey, day: row.day, publishedAt: row.publishedAt, label: row.label, order: index },
                },
            ]);
        });

        for (const [source, entries] of social) {
            const previous = new Map(
                entries.flatMap((entry) => {
                    const key = state.previous.get(StatAliases.keyOf(source, entry.row.externalKey));
                    return key === undefined ? [] : [[entry.row.externalKey, key] as const];
                }),
            );
            const targets = PostMatcher.match(
                entries.map((entry) => entry.row),
                context,
                context.platforms.includes(source),
                claimsOf(source),
                previous,
            );
            targets.forEach((target, position) => {
                const entry = entries[position];
                if (entry === undefined) {
                    return;
                }
                if (target.type === 'post') {
                    results[entry.index] = { match: StatMatch.Auto, songId: target.post.songId, postKey: target.post.key };
                    claimsOf(source).set(target.post.key, entry.row.externalKey);
                } else if (target.type === 'song') {
                    results[entry.index] = { match: StatMatch.Auto, songId: target.songId, postKey: null };
                }
            });
        }
        return results;
    },
};
