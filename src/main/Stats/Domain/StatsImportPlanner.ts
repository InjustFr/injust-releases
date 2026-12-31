import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import { StatAliases, type StatAlias } from './StatAlias';
import { SONG_TIMELINE_KEY, type StatFile } from './StatFile';
import { StatFormats } from './StatFormat';
import { StatGrain } from './StatGrain';
import { StatImport } from './StatImport';
import { StatMatch } from './StatMatch';
import type { StatMatchContext } from './StatMatchContext';
import { StatMatcher, type MatchableRow } from './StatMatcher';
import { StatPeriod } from './StatPeriod';
import { StatRow } from './StatRow';
import { StatSnapshots, type StatSnapshot } from './StatSnapshot';
import type { StatSource } from './StatSource';

export interface PlanEntry {
    readonly file: Pick<StatFile, 'format' | 'records' | 'needsSong'>;
    readonly fileName: string;
    readonly entryName: string | null;
    readonly sha256: string;
    readonly asOf: Day;
    readonly period: StatPeriod | null;
    readonly songId: Id<'Song'> | null;
}

export interface PlannerState {
    readonly imported: ReadonlyMap<string, Instant>;
    readonly snapshots: readonly StatSnapshot[];
    readonly aliases: readonly StatAlias[];
    readonly hints?: ReadonlyMap<string, string>;
}

export interface PlanCounts {
    readonly rows: number;
    readonly new: number;
    readonly updated: number;
    readonly unchanged: number;
    readonly unmatched: number;
    readonly notVideo: number;
}

export interface PlannedFile {
    readonly entry: PlanEntry;
    readonly alreadyImportedOn: Instant | null;
    readonly counts: PlanCounts;
    readonly postedNotTicked: number;
    readonly setAside: boolean;
    readonly statImport: StatImport | null;
}

export interface PlannerIds {
    importId(): Id<'StatImport'>;
    rowId(): Id<'StatRow'>;
}

const MATCHED: readonly StatMatch[] = [StatMatch.Auto, StatMatch.Alias, StatMatch.Manual];

const EMPTY_COUNTS = (rows: number): PlanCounts => ({ rows, new: 0, updated: 0, unchanged: 0, unmatched: 0, notVideo: 0 });

export class ImportOverlay {
    private readonly current = new Map<string, StatSnapshot>();
    private readonly claimMap = new Map<StatSource, Map<string, string>>();
    private readonly previousMap = new Map<string, string>();

    constructor(snapshots: readonly StatSnapshot[]) {
        for (const snapshot of StatSnapshots.current(snapshots)) {
            this.keep(snapshot);
        }
    }

    held(key: string): StatSnapshot | null {
        return this.current.get(key) ?? null;
    }

    claims(): ReadonlyMap<StatSource, ReadonlyMap<string, string>> {
        return this.claimMap;
    }

    previous(): ReadonlyMap<string, string> {
        return this.previousMap;
    }

    keep(snapshot: StatSnapshot): void {
        const key = StatSnapshots.key(snapshot);
        const held = this.current.get(key);
        if (held !== undefined && !StatSnapshots.isNewer(snapshot, held)) {
            return;
        }
        if (held?.postKey !== null && held?.postKey !== undefined) {
            this.claimMap.get(held.source)?.delete(held.postKey);
        }
        this.current.set(key, snapshot);
        if (snapshot.postKey !== null && MATCHED.includes(snapshot.match)) {
            let claimed = this.claimMap.get(snapshot.source);
            if (claimed === undefined) {
                claimed = new Map();
                this.claimMap.set(snapshot.source, claimed);
            }
            claimed.set(snapshot.postKey, snapshot.externalKey);
            this.previousMap.set(StatAliases.keyOf(snapshot.source, snapshot.externalKey), snapshot.postKey);
        }
    }
}

export const StatsImportPlanner = {
    plan(entries: readonly PlanEntry[], state: PlannerState, context: StatMatchContext, now: Instant, ids: PlannerIds): PlannedFile[] {
        const overlay = new ImportOverlay(state.snapshots);
        const aliases = new Map(state.aliases.map((alias) => [StatAliases.keyOf(alias.source, alias.externalKey), alias]));
        const fetched = StatSnapshots.fetchedSources(state.snapshots);
        const seen = new Set<string>();
        const posts = new Map(context.posts.map((post) => [post.key, post]));
        return entries.map((entry): PlannedFile => {
            const { file } = entry;
            const earlier = state.imported.get(entry.sha256) ?? (seen.has(entry.sha256) ? now : null);
            if (earlier !== null) {
                return {
                    entry,
                    alreadyImportedOn: earlier,
                    counts: EMPTY_COUNTS(file.records.length),
                    postedNotTicked: 0,
                    setAside: false,
                    statImport: null,
                };
            }
            seen.add(entry.sha256);
            const period = StatFormats.hasPeriod(file.format) ? (entry.period ?? StatPeriod.Unknown) : null;
            const timelineKey = entry.songId === null ? null : `${SONG_TIMELINE_KEY}:${entry.songId}`;
            if (file.needsSong() && timelineKey === null) {
                const counts = { ...EMPTY_COUNTS(file.records.length), new: file.records.length };
                return { entry, alreadyImportedOn: null, counts, postedNotTicked: 0, setAside: false, statImport: null };
            }
            const rows: MatchableRow[] = file.records.map((record) => ({
                source: record.source,
                grain: record.grain,
                externalKey: record.grain === StatGrain.SongDay && timelineKey !== null ? timelineKey : record.externalKey,
                day: record.day,
                publishedAt: record.publishedAt,
                label: record.label,
                isVideo: record.isVideo,
                songHint: record.songHint,
                songId: record.grain === StatGrain.SongDay ? entry.songId : null,
            }));
            const setAside =
                !StatFormats.isFetched(file.format) &&
                StatFormats.grainOf(file.format) === StatGrain.Post &&
                fetched.has(StatFormats.sourceOf(file.format));
            const matches = setAside
                ? rows.map((row) => ({ match: row.isVideo ? StatMatch.None : StatMatch.NotVideo, songId: null, postKey: null }))
                : StatMatcher.matchAll(rows, context, {
                      aliases,
                      claims: overlay.claims(),
                      previous: new Map([...(state.hints ?? []), ...overlay.previous()]),
                  });
            const importId = ids.importId();
            const statRows = file.records.map((record, index) => {
                const row = rows[index] ?? rows[0];
                const match = matches[index] ?? { match: StatMatch.None, songId: null, postKey: null };
                return StatRow.restore({
                    id: ids.rowId(),
                    importId,
                    source: record.source,
                    grain: record.grain,
                    externalKey: row?.externalKey ?? record.externalKey,
                    day: record.day,
                    publishedAt: record.publishedAt,
                    label: record.label,
                    isVideo: record.isVideo,
                    songId: match.songId,
                    postKey: match.postKey,
                    match: match.match,
                    metrics: period === StatPeriod.All ? record.metrics.unknownWhenZero(['listeners', 'saves']) : record.metrics,
                });
            });
            const statImport = StatImport.create(
                {
                    id: importId,
                    format: file.format,
                    fileName: entry.fileName,
                    entryName: entry.entryName,
                    sha256: entry.sha256,
                    asOf: entry.asOf,
                    period,
                    songId: file.needsSong() ? entry.songId : null,
                    importedAt: now,
                },
                statRows,
            );
            let fresh = 0;
            let updated = 0;
            let unchanged = 0;
            for (const row of statImport.rows()) {
                const snapshot: StatSnapshot = { ...row.toState(), format: file.format, asOf: entry.asOf, period, importedAt: now };
                const held = overlay.held(StatSnapshots.key(snapshot));
                if (held === null) {
                    fresh += 1;
                } else if (StatSnapshots.isNewer(snapshot, held) && !held.metrics.equals(snapshot.metrics)) {
                    updated += 1;
                } else {
                    unchanged += 1;
                }
                overlay.keep(snapshot);
            }
            const states = statImport.rows().map((row) => row.toState());
            return {
                entry,
                alreadyImportedOn: null,
                counts: {
                    rows: states.length,
                    new: fresh,
                    updated,
                    unchanged,
                    unmatched: setAside ? 0 : states.filter((row) => row.match === StatMatch.None).length,
                    notVideo: states.filter((row) => row.match === StatMatch.NotVideo).length,
                },
                postedNotTicked: states.filter((row) => {
                    const post = row.postKey === null ? undefined : posts.get(row.postKey);
                    return post !== undefined && post.status !== WorkStatus.Done;
                }).length,
                setAside,
                statImport,
            };
        });
    },
};
