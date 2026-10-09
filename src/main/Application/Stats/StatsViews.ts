import type { KindFiguresView, PostView, SongRefView, StatImportView, StatRowView, StatsView } from '../../../contract/views';
import { POST_KINDS, type PostKind } from '../../Domain/Publishing/PostKind';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import { WorkStatus } from '../../Domain/Shared/WorkStatus';
import { PostMatcher } from '../../Domain/Stats/PostMatcher';
import { SongMatcher } from '../../Domain/Stats/SongMatcher';
import { StatFigures } from '../../Domain/Stats/StatFigures';
import { StatFormats } from '../../Domain/Stats/StatFormat';
import { StatGrain } from '../../Domain/Stats/StatGrain';
import { STAT_POST_WINDOW_DAYS, STAT_SUGGESTIONS_MAX, STAT_UNMATCHED_SHOWN } from '../../Domain/Stats/StatLimits';
import { StatMatch } from '../../Domain/Stats/StatMatch';
import type { StatImportSummary } from '../../Domain/Stats/StatsRepository';
import type { StatSnapshot } from '../../Domain/Stats/StatSnapshot';
import { STAT_SOURCES } from '../../Domain/Stats/StatSource';
import { StatValues } from '../../Domain/Stats/StatValues';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import type { PublishingViews } from '../Publishing/PublishingViews';
import { metricsView, periodView, type ResultsViews } from './ResultsViews';
import { StatMatching } from './StatMatching';

const MATCHED: readonly string[] = [StatMatch.Auto, StatMatch.Alias, StatMatch.Manual];

const PERIODS = ['7day', '28day', '12months', 'all', 'unknown'];

const compareDaysDesc = (a: Day | null, b: Day | null): number => (b?.epochDays() ?? -Infinity) - (a?.epochDays() ?? -Infinity);

const byCreation = (a: { created: number; song: SongRefView | null }, b: { created: number; song: SongRefView | null }): number => {
    if (a.created !== b.created) {
        return a.created < b.created ? -1 : 1;
    }
    const left = a.song?.id ?? '';
    const right = b.song?.id ?? '';
    return left < right ? -1 : left > right ? 1 : 0;
};

export class StatsViews {
    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
        private readonly results: ResultsViews,
        private readonly publishing: PublishingViews,
    ) {}

    page(imports: readonly StatImportSummary[]): StatsView {
        const figures = this.results.stats();
        const current = figures.current();
        const unmatched = current
            .filter((row) => row.match === StatMatch.None)
            .sort((a, b) => compareDaysDesc(a.day, b.day) || a.id.localeCompare(b.id));
        return {
            today: this.today.toString(),
            imports: [...imports]
                .sort((a, b) => b.importedAt.epochMs() - a.importedAt.epochMs() || b.id.localeCompare(a.id))
                .map((summary) => this.importView(summary)),
            unmatched: unmatched.slice(0, STAT_UNMATCHED_SHOWN).map((row) => this.row(row)),
            unmatchedCount: unmatched.length,
            ignoredCount: current.filter((row) => row.match === StatMatch.Ignored).length,
            notVideoCount: current.filter((row) => row.match === StatMatch.NotVideo).length,
            postedNotTicked: this.postedNotTicked(current),
            byKind: this.byKind(figures),
            spotifySongs: this.spotifySongs(figures),
            coverage: STAT_SOURCES.map((source) => {
                const days = current
                    .filter((row) => row.source === source && row.day !== null)
                    .map((row) => row.day?.toString() ?? '')
                    .sort();
                return { source, from: days.at(0) ?? null, to: days.at(-1) ?? null };
            }),
        };
    }

    importView(summary: StatImportSummary): StatImportView {
        const song = summary.songId === null ? null : this.index.findSong(summary.songId);
        return {
            id: summary.id,
            format: summary.format,
            source: StatFormats.sourceOf(summary.format),
            name: summary.fileName,
            entry: summary.entryName,
            asOf: summary.asOf.toString(),
            period: summary.period,
            rows: summary.rowCount,
            importedAt: summary.importedAt.toString(),
            song: song === null ? null : { id: song.id(), title: song.title() },
        };
    }

    row(row: StatSnapshot): StatRowView {
        const song = row.songId === null ? null : this.songRef(row.songId);
        const planned = row.postKey === null ? null : this.results.planned(row.postKey);
        return {
            id: row.id,
            source: row.source,
            day: row.day?.toString() ?? null,
            label: row.label,
            isVideo: row.isVideo,
            metrics: metricsView(row.metrics),
            asOf: row.asOf.toString(),
            match: row.match,
            song,
            post: planned === null ? null : this.publishing.post(planned),
            suggestions: row.match === StatMatch.None ? this.suggestions(row) : { songs: [], posts: [] },
        };
    }

    private suggestions(row: StatSnapshot): StatRowView['suggestions'] {
        const context = StatMatching.context(this.index, this.today);
        const songIds =
            row.grain === StatGrain.SongPeriod
                ? SongMatcher.match(
                      { title: row.label ?? '', releaseDate: StatValues.iso(row.externalKey.split('|').at(-1) ?? '') },
                      context.songs,
                  ).suggestions
                : PostMatcher.namedSongs(row.label, context).slice(0, STAT_SUGGESTIONS_MAX);
        const day = row.day;
        const posts: PostView[] =
            row.grain === StatGrain.Post && row.isVideo && day !== null
                ? this.publishing.plan
                      .between(day.plus(-STAT_POST_WINDOW_DAYS), day.plus(STAT_POST_WINDOW_DAYS))
                      .map((planned) => this.publishing.post(planned))
                : [];
        return {
            songs: songIds.flatMap((songId) => {
                const song = this.songRef(songId);
                return song === null ? [] : [song];
            }),
            posts,
        };
    }

    private postedNotTicked(current: readonly StatSnapshot[]): StatsView['postedNotTicked'] {
        return current
            .filter((row) => row.grain === StatGrain.Post && MATCHED.includes(row.match) && row.postKey !== null)
            .flatMap((row) => {
                const planned = row.postKey === null ? null : this.results.planned(row.postKey);
                if (planned === null || planned.status === WorkStatus.Done) {
                    return [];
                }
                return [{ post: this.publishing.post(planned), source: row.source, day: (row.day ?? planned.day).toString() }];
            })
            .sort((a, b) => a.day.localeCompare(b.day) || STAT_SOURCES.indexOf(a.source) - STAT_SOURCES.indexOf(b.source));
    }

    private byKind(figures: StatFigures): KindFiguresView[] {
        const kinds = figures.byKind<PostKind>((key) => this.results.planned(key)?.kind ?? null);
        return POST_KINDS.flatMap((kind) => {
            const platforms = kinds.get(kind);
            return platforms === undefined
                ? []
                : [{ kind, platforms: [...platforms].sort((a, b) => STAT_SOURCES.indexOf(a.source) - STAT_SOURCES.indexOf(b.source)) }];
        });
    }

    private spotifySongs(figures: StatFigures): StatsView['spotifySongs'] {
        const groups = new Map<string, { song: SongRefView | null; label: string; created: number; rows: StatSnapshot[] }>();
        for (const row of figures.spotifyLabels()) {
            const song = MATCHED.includes(row.match) && row.songId !== null ? this.songRef(row.songId) : null;
            const key = song === null ? `label:${row.label ?? row.externalKey}` : `song:${song.id}`;
            const group = groups.get(key) ?? {
                song,
                label: song?.title ?? row.label ?? row.externalKey,
                created: song === null || row.songId === null ? Number.POSITIVE_INFINITY : this.createdAt(row.songId),
                rows: [],
            };
            group.rows.push(row);
            groups.set(key, group);
        }
        return [...groups.values()]
            .map((group) => {
                const periods = new Map<string, StatSnapshot[]>();
                for (const row of group.rows) {
                    periods.set(row.period ?? 'unknown', [...(periods.get(row.period ?? 'unknown') ?? []), row]);
                }
                return {
                    created: group.created,
                    song: group.song,
                    label: group.label,
                    periods: [...periods]
                        .map(([, rows]) => {
                            const sum = StatFigures.sum(rows);
                            return periodView({
                                period: rows[0]?.period ?? 'unknown',
                                ...sum,
                                twice: rows.length > 1,
                            });
                        })
                        .sort((a, b) => PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period)),
                };
            })
            .sort((a, b) => byCreation(a, b) || a.label.localeCompare(b.label, 'fr', { numeric: true }))
            .map((entry) => ({ song: entry.song, label: entry.label, periods: entry.periods }));
    }

    private createdAt(songId: Id<'Song'>): number {
        return this.index.findSong(songId)?.createdAt().epochMs() ?? Number.POSITIVE_INFINITY;
    }

    private songRef(songId: Id<'Song'>): SongRefView | null {
        const song = this.index.findSong(songId);
        return song === null ? null : { id: song.id(), title: song.title() };
    }
}
