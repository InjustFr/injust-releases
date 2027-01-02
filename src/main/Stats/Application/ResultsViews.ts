import type {
    PlatformFiguresView,
    PromotionReviewView,
    ReleaseResultsView,
    SongResultsView,
    SpotifySongFiguresView,
    StatMetricKey,
    StatMetricsView,
    VideoViewsView,
} from '../../../contract/views';
import type { Release } from '../../Catalog/Domain/Release';
import { StepKey } from '../../Planning/Domain/Template/StepKey';
import { Campaigns } from '../../Publishing/Domain/Campaigns';
import type { PlannedPost } from '../../Publishing/Domain/PlannedPost';
import { PostKey } from '../../Publishing/Domain/PostKey';
import { PostOrigin } from '../../Publishing/Domain/PostOrigin';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Metrics } from '../Domain/Metrics';
import { StatFigures, type PeriodFigures } from '../Domain/StatFigures';
import { StatGrain } from '../Domain/StatGrain';
import { SONG_RESULTS_POSTS_SHOWN } from '../Domain/StatLimits';
import type { StatSnapshot } from '../Domain/StatSnapshot';
import { STAT_SOURCES, type StatSource } from '../Domain/StatSource';
import type { CatalogIndex } from '../../Publishing/Application/CatalogIndex';
import { releaseRef } from '../../Catalog/Application/ReleaseRef';
import type { PublishingViews } from '../../Publishing/Application/PublishingViews';

export const VIEW_METRICS: readonly StatMetricKey[] = [
    'views',
    'reach',
    'likes',
    'comments',
    'shares',
    'saves',
    'follows',
    'streams',
    'listeners',
    'monthly_listeners',
    'followers',
    'playlist_adds',
    'watch_hours',
    'subscribers',
    'profile_views',
];

export const REVIEW_DAYS = 84;
const RHYTHM_BEFORE = -14;

export function metricsView(metrics: Metrics): StatMetricsView {
    const view: StatMetricsView = {};
    for (const key of VIEW_METRICS) {
        if (metrics.has(key)) {
            view[key] = metrics.get(key);
        }
    }
    return view;
}

const bySourceOrder = (a: { source: StatSource }, b: { source: StatSource }): number =>
    STAT_SOURCES.indexOf(a.source) - STAT_SOURCES.indexOf(b.source);

const PERIODS = ['7day', '28day', '12months', 'all', 'unknown'];

export const periodView = (figures: PeriodFigures): SpotifySongFiguresView => ({
    period: figures.period,
    metrics: metricsView(figures.metrics),
    asOf: figures.asOf?.toString() ?? '',
    twice: figures.twice,
});

export class ResultsViews {
    private readonly figures: StatFigures;

    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
        snapshots: readonly StatSnapshot[],
        private readonly publishing: PublishingViews,
    ) {
        this.figures = new StatFigures(snapshots);
    }

    stats(): StatFigures {
        return this.figures;
    }

    planned(key: string): PlannedPost | null {
        try {
            return this.publishing.plan.post(PostKey.parse(key));
        } catch {
            return null;
        }
    }

    platforms(rows: readonly StatSnapshot[]): PlatformFiguresView[] {
        return [...this.figures.bySource(rows)]
            .map(([source, list]) => {
                const sum = StatFigures.sum(list);
                return { source, posts: sum.rows, metrics: metricsView(sum.metrics), asOf: sum.asOf?.toString() ?? null };
            })
            .sort(bySourceOrder);
    }

    mostViewedBySong(): Map<string, VideoViewsView[]> {
        const groups = this.figures.groups<Id<'Song'>>((row) => StatFigures.songOf(row, this.songOfPost) ?? undefined);
        const bySong = new Map<string, VideoViewsView[]>();
        for (const { key, source, best } of groups) {
            const views = best?.metrics.get('views') ?? null;
            if (views !== null) {
                bySong.set(key, [...(bySong.get(key) ?? []), { source, views }]);
            }
        }
        return bySong;
    }

    song(songId: Id<'Song'>, from: Day | null = null): SongResultsView | null {
        const rows = this.figures
            .songRows(songId, this.songOfPost)
            .filter((row) => from === null || (row.day !== null && !row.day.isBefore(from)));
        const spotify = this.figures
            .spotifySong([songId])
            .map(periodView)
            .sort((a, b) => PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period));
        if (rows.length === 0 && spotify.length === 0) {
            return null;
        }
        const keyed = new Map<string, StatSnapshot[]>();
        for (const row of rows) {
            if (row.postKey !== null && this.planned(row.postKey) !== null) {
                keyed.set(row.postKey, [...(keyed.get(row.postKey) ?? []), row]);
            }
        }
        const posts = [...keyed]
            .map(([key, list]) => ({ planned: this.planned(key), list }))
            .flatMap((entry) => (entry.planned === null ? [] : [{ planned: entry.planned, list: entry.list }]))
            .sort((a, b) => b.planned.day.epochDays() - a.planned.day.epochDays())
            .slice(0, SONG_RESULTS_POSTS_SHOWN)
            .map((entry) => ({ post: this.publishing.post(entry.planned), figures: this.platforms(entry.list) }));
        return {
            platforms: this.platforms(rows),
            spotify,
            posts,
            songOnly: rows.filter((row) => row.postKey === null).length,
        };
    }

    release(release: Release): ReleaseResultsView | null {
        const songs = this.index.songsOf(release);
        const shared = songs.flatMap((song) =>
            this.index
                .releasesOf(song.id())
                .filter((other) => other.id() !== release.id())
                .map((other) => ({ song: { id: song.id(), title: song.title() }, release: releaseRef(other, this.today) })),
        );
        const spotify = this.figures
            .spotifySong(songs.map((song) => song.id()))
            .sort((a, b) => PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period))
            .map((figures) => ({
                period: figures.period,
                metrics: metricsView(figures.metrics),
                asOf: figures.asOf?.toString() ?? '',
                sharedSongs: shared,
            }));
        const releaseOn = release.releaseOn();
        const window = releaseOn === null ? null : this.figures.window(releaseOn);
        const keys = new Set(this.releasePosts(release).map((post) => post.key.toString()));
        const platforms = this.platforms(this.figures.postRows().filter((row) => row.postKey !== null && keys.has(row.postKey)));
        if (spotify.length === 0 && window === null && platforms.length === 0) {
            return null;
        }
        return {
            spotify,
            window:
                window === null
                    ? null
                    : {
                          streams: window.streams,
                          followersGained: window.followersGained,
                          from: window.from.toString(),
                          to: window.to.toString(),
                          covered: window.covered,
                      },
            platforms,
        };
    }

    review(release: Release): PromotionReviewView {
        const releaseOn = release.releaseOn();
        const day = releaseOn?.plus(REVIEW_DAYS) ?? this.today;
        const start = Campaigns.startOf(release, this.index.planOf(release), this.index.zone) ?? releaseOn;
        const step = this.index.planOf(release).step(StepKey.PromoCheckpoint);
        const current = this.figures.current();
        return {
            release: releaseRef(release, this.today),
            day: day.toString(),
            reviewStep: step === null ? null : { stepId: step.id(), status: step.status() },
            songs: this.index.songsOf(release).map((song) => ({
                song: { id: song.id(), title: song.title() },
                promotion: this.publishing.song(song),
                results: this.song(song.id(), start) ?? { platforms: [], spotify: [], posts: [], songOnly: 0 },
            })),
            coverage: STAT_SOURCES.map((source) => {
                const rows = current.filter((row) => row.source === source);
                const latest = rows.reduce<Day | null>((best, row) => (best === null || row.asOf.isAfter(best) ? row.asOf : best), null);
                const covers =
                    releaseOn !== null &&
                    rows.some((row) =>
                        row.grain === StatGrain.SongPeriod
                            ? !row.asOf.isBefore(releaseOn)
                            : row.day !== null && !row.day.isBefore(releaseOn) && !row.day.isAfter(day),
                    );
                return { source, covers, asOf: latest?.toString() ?? null };
            }),
        };
    }

    private readonly songOfPost = (key: string): Id<'Song'> | null | undefined => {
        const planned = this.planned(key);
        return planned === null ? undefined : planned.songId;
    };

    private releasePosts(release: Release): PlannedPost[] {
        const releaseOn = release.releaseOn();
        const songs = new Set<string>(release.songIds());
        return this.publishing.plan.posts.filter((post) => {
            if (post.key.isWeek()) {
                return post.key.releaseId() === release.id();
            }
            if (post.origin === PostOrigin.Step) {
                return post.release?.id() === release.id();
            }
            return (
                (post.origin === PostOrigin.Rhythm || post.origin === PostOrigin.Episode) &&
                releaseOn !== null &&
                post.songId !== null &&
                songs.has(post.songId) &&
                !post.day.isBefore(releaseOn.plus(RHYTHM_BEFORE)) &&
                !post.day.isAfter(releaseOn.plus(REVIEW_DAYS))
            );
        });
    }
}
