import type { SeriesEpisodesView, SeriesListView, SeriesRefView, SeriesView } from '../../../contract/views';
import type { PlannedPost } from '../../Domain/Publishing/PlannedPost';
import type { Post } from '../../Domain/Publishing/Post';
import { PostKey } from '../../Domain/Publishing/PostKey';
import type { IsSkipped, Series } from '../../Domain/Publishing/Series';
import { PILOT_EPISODES } from '../../Domain/Publishing/SeriesConstants';
import { SeriesState } from '../../Domain/Publishing/SeriesState';
import { VideoProgress } from '../../Domain/Publishing/VideoProgress';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import { WorkStatus, WorkStatuses } from '../../Domain/Shared/WorkStatus';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { PublishingViews } from './PublishingViews';

export const SeriesSkips = {
    of(records: readonly Post[], seriesId: Id<'Series'>): IsSkipped {
        const skipped = new Set(
            records
                .filter((record) => record.slot()?.seriesId() === seriesId && record.status() === WorkStatus.Skipped)
                .map((record) => record.key().toString()),
        );
        return (day) => skipped.has(PostKey.episode(seriesId, day).toString());
    },
};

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
            kind: series.kind(),
            featuresSongs: series.featuresSongs(),
            state: series.state(),
            feedsRhythm,
            everyDays: series.everyDays(),
            firstOn: series.cadence()?.first.toString() ?? null,
            next:
                next === null
                    ? null
                    : { key: next.key.toString(), day: next.day.toString(), number: next.episode, progress: next.progress },
            published: posts.filter((post) => post.status === WorkStatus.Done).length,
            readyAhead: ahead.filter((post) => post.progress !== VideoProgress.Unshot).length,
            pilot: feedsRhythm ? null : this.pilot(series),
            deletable: !feedsRhythm && !this.index.posts().some((record) => record.seriesId() === series.id()),
        };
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
        return series.pilotMade(this.today, SeriesSkips.of(this.index.posts(), series.id()));
    }

    private postsOf(series: Series): PlannedPost[] {
        return this.publishing.plan.posts.filter((post) => post.seriesId === series.id());
    }
}
