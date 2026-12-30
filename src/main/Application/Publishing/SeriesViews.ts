import type { SeriesEpisodesView, SeriesListView, SeriesRefView, SeriesView } from '../../../contract/views';
import { LinkTargetType } from '../../Domain/Library/LinkTarget';
import { Episodes } from '../../Domain/Publishing/Episodes';
import type { PlannedPost } from '../../Domain/Publishing/PlannedPost';
import type { Series } from '../../Domain/Publishing/Series';
import { PILOT_EPISODES } from '../../Domain/Publishing/SeriesConstants';
import { SeriesState } from '../../Domain/Publishing/SeriesState';
import { VideoProgress } from '../../Domain/Publishing/VideoProgress';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import { WorkStatus, WorkStatuses } from '../../Domain/Shared/WorkStatus';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { PublishingViews } from './PublishingViews';

export class SeriesViews {
    private readonly publishing: PublishingViews;

    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
    ) {
        this.publishing = new PublishingViews(index, today);
    }

    list(): SeriesListView {
        const rhythm = this.index.rhythmSeriesId === null ? null : this.index.findSeries(this.index.rhythmSeriesId);
        return {
            today: this.today.toString(),
            rhythmEveryDays: this.index.publishingSettings.everyDays,
            rhythmSeries: rhythm === null ? null : SeriesViews.ref(rhythm),
            series: this.index.series().map((series) => this.view(series)),
        };
    }

    episodes(seriesId: Id<'Series'>): SeriesEpisodesView {
        const series = this.index.oneSeries(seriesId);
        const posts = this.postsOf(series);
        return {
            series: this.view(series),
            upcoming: posts.filter((post) => !post.day.isBefore(this.today)).map((post) => this.publishing.post(post)),
            past: posts
                .filter((post) => post.day.isBefore(this.today))
                .reverse()
                .map((post) => this.publishing.post(post)),
        };
    }

    pilotsDue(): SeriesRefView[] {
        return this.index
            .series()
            .filter((series) => series.state() === SeriesState.Pilot && this.pilotMade(series) >= PILOT_EPISODES)
            .map((series) => SeriesViews.ref(series));
    }

    view(series: Series): SeriesView {
        const posts = this.postsOf(series);
        const ahead = posts.filter((post) => !post.day.isBefore(this.today) && WorkStatuses.isOpen(post.status));
        const next = ahead[0] ?? null;
        const feedsRhythm = series.id() === this.index.rhythmSeriesId;
        return {
            id: series.id(),
            name: series.name(),
            premise: series.premise(),
            rules: series.rules(),
            videos: series.videos().map(({ day, kind }) => ({ day, kind })),
            videosPerShoot: series.videosPerShoot(),
            state: series.state(),
            feedsRhythm,
            everyDays: series.everyDays(),
            firstOn: series.cadence()?.first.toString() ?? null,
            next:
                next === null
                    ? null
                    : {
                          key: next.key.toString(),
                          day: next.day.toString(),
                          number: next.episode,
                          kind: next.kind,
                          progress: next.progress,
                      },
            published: posts.filter((post) => post.status === WorkStatus.Done).length,
            readyAhead: [...Map.groupBy(ahead, Episodes.groupOf).values()].filter((videos) =>
                videos.every((post) => post.progress !== VideoProgress.Unshot),
            ).length,
            pilot: feedsRhythm ? null : this.pilot(series),
            deletable: !feedsRhythm && !this.index.posts().some((record) => record.isHistoryOf(series.id())) && !this.hasShoot(series),
        };
    }

    private hasShoot(series: Series): boolean {
        return this.index
            .shoots()
            .some(
                (shoot) =>
                    shoot.seriesId() === series.id() &&
                    (this.index.posts().some((post) => post.shootId() === shoot.id()) ||
                        this.index.linksOf({ type: LinkTargetType.Shoot, id: shoot.id() }).length > 0),
            );
    }

    static ref(series: Series): SeriesRefView {
        return { id: series.id(), name: series.name() };
    }

    private pilot(series: Series): SeriesView['pilot'] {
        const made = this.pilotMade(series);
        if (series.state() === SeriesState.Pilot) {
            return { made, decisionDue: made >= PILOT_EPISODES, keepOn: series.nextSlotAfter(this.today)?.toString() ?? null };
        }
        return series.state() !== SeriesState.Active && made < PILOT_EPISODES ? { made, decisionDue: false, keepOn: null } : null;
    }

    private pilotMade(series: Series): number {
        return [...Map.groupBy(this.postsOf(series), Episodes.groupOf).values()].filter(
            (videos) => videos.every((post) => !WorkStatuses.isOpen(post.status)) && videos.some((post) => post.status === WorkStatus.Done),
        ).length;
    }

    private postsOf(series: Series): PlannedPost[] {
        return this.publishing.plan.posts.filter((post) => post.seriesId === series.id());
    }
}
