import type { SeriesListView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../../Domain/Publishing/Exception/SeriesNameTaken';
import { SeriesVideosFeedRhythm } from '../../../Domain/Publishing/Exception/SeriesVideosFeedRhythm';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { Id } from '../../../Domain/Shared/Id';
import type { Instant } from '../../../Domain/Shared/Instant';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { EditSeries } from './EditSeries';

export class EditSeriesHandler {
    constructor(
        private readonly series: SeriesRepository,
        private readonly posts: PostRepository,
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSeriesHandler,
    ) {}

    handle(command: EditSeries): SeriesListView {
        this.transaction.run(() => {
            const now = this.today.now();
            const today = this.today.date();
            const series = this.series.get(command.seriesId);
            const feedsRhythm = this.preferences.get().rhythmSeriesId() === series.id();
            if (feedsRhythm && command.fields.videos.length > 1) {
                throw new SeriesVideosFeedRhythm();
            }
            const before = { first: series.cadence()?.first, everyDays: series.everyDays(), several: series.hasSeveralVideos() };
            const offset = series.describe(command.fields, now);
            if (this.series.nameTaken(series.name(), series.id())) {
                throw new SeriesNameTaken();
            }
            if (!feedsRhythm && (command.everyDays !== null || command.firstOn !== null)) {
                series.reschedule(
                    {
                        everyDays: command.everyDays ?? series.everyDays(),
                        first: command.firstOn?.plus(offset) ?? series.cadence()?.first ?? today.plus(1),
                    },
                    today,
                    now,
                );
            }
            series.checkVideosFit();
            const first = series.cadence()?.first;
            const several = before.several || series.hasSeveralVideos();
            if (several && series.everyDays() === before.everyDays && before.first !== undefined && first !== undefined) {
                const days = before.first.daysUntil(first) % before.everyDays;
                this.shiftEpisodes(series.id(), days, command.firstOn !== null, now);
            }
            this.series.save(series);
        });
        return this.show.handle();
    }

    private shiftEpisodes(seriesId: Id<'Series'>, days: number, onlyPlanned: boolean, now: Instant): void {
        if (days === 0) {
            return;
        }
        const today = this.today.date();
        const posts = this.posts.all().filter((post) => post.slot()?.seriesId() === seriesId);
        const planned = new Set(
            posts.filter((post) => post.isBlank() && !post.day().isBefore(today)).map((post) => post.episodeFrom()?.toString()),
        );
        for (const post of posts) {
            const from = post.episodeFrom();
            if (from !== null && (!onlyPlanned || planned.has(from.toString()))) {
                this.posts.save(post.refreshed(post.kind(), from.plus(days), now));
            }
        }
    }
}
