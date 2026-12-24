import type {
    SongRefView,
    StatAllView,
    StatGroupTableView,
    StatOverviewView,
    StatProgressionView,
    StatsView,
    StatVideoView,
} from '../../../contract/views';
import type { PlannedPost } from '../../Domain/Publishing/PlannedPost';
import { POST_KINDS, type PostKind } from '../../Domain/Publishing/PostKind';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import { Engagement } from '../../Domain/Stats/Engagement';
import { StatFigures, type GroupFigures } from '../../Domain/Stats/StatFigures';
import type { StatSnapshot } from '../../Domain/Stats/StatSnapshot';
import { StatSource } from '../../Domain/Stats/StatSource';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { releaseRef } from '../Catalog/ReleaseRef';
import { metricsView, type ResultsViews } from './ResultsViews';

type Progress = Pick<StatsView, 'all' | 'overview' | 'progression' | 'bySeries' | 'bySong' | 'videos' | 'byKind'>;

export class ProgressViews {
    private readonly figures: StatFigures;

    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
        private readonly results: ResultsViews,
    ) {
        this.figures = results.stats();
    }

    page(): Progress {
        const kinds = this.figures.groups<PostKind>((row) => this.planned(row)?.kind ?? undefined);
        return {
            all: this.all(),
            overview: this.overview(),
            progression: this.progression(),
            bySeries: this.bySeries(),
            bySong: this.bySong(),
            videos: this.videos(),
            byKind: new Set(kinds.map((group) => group.key)).size < 2 ? [] : this.tables(kinds, POST_KINDS, () => null, true),
        };
    }

    private all(): StatAllView | null {
        const overview = this.figures.allOverview();
        return overview === null
            ? null
            : {
                  platforms: overview.platforms.map((entry) => ({ source: entry.source, asOf: entry.asOf.toString() })),
                  now: overview.now,
                  previous: overview.previous,
                  months: this.figures.allMonths().map((month) => ({ ...month, parts: [...month.parts] })),
              };
    }

    private overview(): StatOverviewView {
        const audience = this.figures.audienceOverview();
        return {
            social: this.figures.overview().map((entry) => ({ ...entry, asOf: entry.asOf.toString() })),
            spotify: audience === null ? null : { ...audience, asOf: audience.asOf.toString() },
        };
    }

    private progression(): StatProgressionView {
        const audience = this.figures.audience();
        return {
            months: this.figures.months().map((entry) => ({
                source: entry.source,
                asOf: entry.asOf.toString(),
                months: entry.months.map((month) => ({ ...month, views: [...month.views] })),
            })),
            spotify:
                audience === null
                    ? null
                    : {
                          asOf: audience.asOf.toString(),
                          days: audience.days.map((entry) => ({ ...entry, day: entry.day.toString() })),
                          releases: this.releaseDays(),
                      },
        };
    }

    private releaseDays(): { day: string; title: string }[] {
        return this.index
            .releases()
            .flatMap((release) => {
                const day = release.releaseOn();
                return day === null || day.isAfter(this.today)
                    ? []
                    : [{ day: day.toString(), title: releaseRef(release, this.today).title }];
            })
            .sort((a, b) => a.day.localeCompare(b.day));
    }

    private bySeries(): StatGroupTableView[] {
        const groups = this.figures.groups<Id<'Series'> | null>((row) => this.seriesOf(row)?.id() ?? null);
        const order = [...this.index.series().map((series) => series.id()), null];
        return this.tables(groups, order, (id) => (id === null ? null : (this.index.findSeries(id)?.name() ?? null)), true);
    }

    private bySong(): StatGroupTableView[] {
        const groups = this.figures.groups<Id<'Song'>>((row) => this.songIdOf(row) ?? undefined);
        const order = [...this.index.songs()].sort((a, b) => a.createdAt().epochMs() - b.createdAt().epochMs()).map((song) => song.id());
        return this.tables(groups, order, (id) => this.index.findSong(id)?.title() ?? null, false);
    }

    private tables<K extends string | null>(
        groups: readonly GroupFigures<K>[],
        order: readonly K[],
        nameOf: (key: K) => string | null,
        bestWithSong: boolean,
    ): StatGroupTableView[] {
        const position = new Map(order.map((key, at) => [key, at]));
        const tables = new Map<StatSource, GroupFigures<K>[]>();
        for (const group of groups) {
            tables.set(group.source, [...(tables.get(group.source) ?? []), group]);
        }
        return [...tables].map(([source, list]) => ({
            source,
            asOf: list[0]?.asOf.toString() ?? '',
            rows: list
                .sort((a, b) => (position.get(a.key) ?? order.length) - (position.get(b.key) ?? order.length))
                .map((group) => ({
                    id: group.key,
                    name: nameOf(group.key),
                    videos: group.videos,
                    views: group.views,
                    engagement: group.engagement,
                    sharesPer100: group.sharesPer100,
                    best:
                        group.best === null
                            ? null
                            : {
                                  day: group.best.day?.toString() ?? null,
                                  views: group.best.metrics.get('views') ?? 0,
                                  song: bestWithSong ? (this.songOf(group.best)?.title ?? null) : null,
                              },
                    recent: group.recent,
                    previous: group.previous,
                })),
        }));
    }

    private videos(): StatVideoView[] {
        return this.figures
            .matchedVideos()
            .sort((a, b) => (b.day?.epochDays() ?? 0) - (a.day?.epochDays() ?? 0) || a.id.localeCompare(b.id))
            .map((row) => {
                const series = this.seriesOf(row);
                return {
                    id: row.id,
                    source: row.source,
                    day: row.day?.toString() ?? null,
                    song: this.songOf(row),
                    series: series === null ? null : { id: series.id(), name: series.name() },
                    engagement: Engagement.of([row]).rate,
                    sharesPer100: row.source === StatSource.Instagram ? Engagement.sharesPer100([row]).rate : null,
                    metrics: metricsView(row.metrics),
                };
            });
    }

    private planned(row: StatSnapshot): PlannedPost | null {
        return row.postKey === null ? null : this.results.planned(row.postKey);
    }

    private seriesOf(row: StatSnapshot) {
        const id = this.planned(row)?.seriesId ?? null;
        return id === null ? null : this.index.findSeries(id);
    }

    private songIdOf(row: StatSnapshot): Id<'Song'> | null {
        return StatFigures.songOf(row, (key) => {
            const planned = this.results.planned(key);
            return planned === null ? undefined : planned.songId;
        });
    }

    private songOf(row: StatSnapshot): SongRefView | null {
        const id = this.songIdOf(row);
        const song = id === null ? null : this.index.findSong(id);
        return song === null ? null : { id: song.id(), title: song.title() };
    }
}
