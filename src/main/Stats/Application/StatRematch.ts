import type { PostRepository } from '../../Publishing/Domain/PostRepository';
import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import { StatAliases } from '../Domain/StatAlias';
import { StatGrain } from '../Domain/StatGrain';
import { StatMatch } from '../Domain/StatMatch';
import { StatSnapshots } from '../Domain/StatSnapshot';
import type { StatSource } from '../Domain/StatSource';
import { StatMatcher, type MatchableRow } from '../Domain/StatMatcher';
import type { StatRow } from '../Domain/StatRow';
import type { StatsRepository } from '../Domain/StatsRepository';
import { ImportOverlay } from '../Domain/StatsImportPlanner';
import { StatValues } from '../Domain/StatValues';
import type { CatalogIndex } from '../../Publishing/Application/CatalogIndex';
import { keepMatchedPosts } from './KeepMatchedPosts';
import { StatMatching } from './StatMatching';

const groupKey = (row: StatRow): string => {
    const data = row.toState();
    return [data.source, data.grain, data.externalKey, data.day?.toString() ?? ''].join('|');
};

const matchable = (row: StatRow): MatchableRow => {
    const data = row.toState();
    const releaseDate = data.grain === StatGrain.SongPeriod ? StatValues.iso(data.externalKey.split('|').at(-1) ?? '') : null;
    return {
        source: data.source,
        grain: data.grain,
        externalKey: data.externalKey,
        day: data.day,
        publishedAt: data.publishedAt,
        label: data.label,
        isVideo: data.isVideo,
        songHint: data.grain === StatGrain.SongPeriod ? { title: data.label ?? '', releaseDate } : null,
        songId: data.songId,
    };
};

export const StatRematch = {
    unmatched(source: StatSource, index: CatalogIndex, today: Day, stats: StatsRepository, posts: PostRepository, now: Instant): void {
        const rows = stats.rowsMatched(StatMatch.None).filter((row) => row.source() === source);
        StatRematch.run(rows, index, today, stats, posts, now);
    },

    run(rows: readonly StatRow[], index: CatalogIndex, today: Day, stats: StatsRepository, posts: PostRepository, now: Instant): void {
        const counting = StatSnapshots.counting(stats.snapshots());
        const countingIds = new Set(counting.map((snapshot) => snapshot.id));
        const visible = rows.filter((row) => countingIds.has(row.id()));
        if (visible.length === 0) {
            return;
        }
        const ids = new Set(visible.map((row) => row.id()));
        const overlay = new ImportOverlay(counting.filter((snapshot) => !ids.has(snapshot.id)));
        const groups = new Map<string, StatRow[]>();
        for (const row of visible) {
            groups.set(groupKey(row), [...(groups.get(groupKey(row)) ?? []), row]);
        }
        const leaders = [...groups.values()].flatMap((group) => group.slice(0, 1));
        const results = StatMatcher.matchAll(leaders.map(matchable), StatMatching.context(index, today), {
            aliases: new Map(stats.aliases().map((alias) => [StatAliases.keyOf(alias.source, alias.externalKey), alias])),
            claims: overlay.claims(),
            previous: overlay.previous(),
        });
        leaders.forEach((leader, position) => {
            const result = results[position];
            if (result === undefined) {
                return;
            }
            for (const row of groups.get(groupKey(leader)) ?? []) {
                row.settle(result);
                stats.saveRow(row);
            }
        });
        keepMatchedPosts(visible, posts, now);
    },
};
