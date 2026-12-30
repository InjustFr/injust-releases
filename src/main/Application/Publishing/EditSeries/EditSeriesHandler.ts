import type { SeriesListView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../../Domain/Publishing/Exception/SeriesNameTaken';
import { SeriesVideosFeedRhythm } from '../../../Domain/Publishing/Exception/SeriesVideosFeedRhythm';
import { SERIES_DAY_RANGE } from '../../../Domain/Publishing/SeriesConstants';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { Day } from '../../../Domain/Shared/Day';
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
            const daysOf = (): string => String(series.videos().map((video) => video.day));
            const before = {
                first: series.cadence()?.first,
                everyDays: series.everyDays(),
                several: series.hasSeveralVideos(),
                days: daysOf(),
            };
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
                if (daysOf() === before.days) {
                    const next = (day: Day): number => (today.daysUntil(day) + SERIES_DAY_RANGE * before.everyDays) % before.everyDays;
                    this.shiftEpisodes(series.id(), next(first) - next(before.first), today, now);
                } else {
                    this.shiftEpisodes(series.id(), before.first.daysUntil(first) % before.everyDays, null, now);
                }
            }
            this.series.save(series);
        });
        return this.show.handle();
    }

    private shiftEpisodes(seriesId: Id<'Series'>, days: number, notBefore: Day | null, now: Instant): void {
        if (days === 0) {
            return;
        }
        for (const post of this.posts.all().filter((row) => row.slot()?.seriesId() === seriesId)) {
            const from = post.episodeFrom();
            if (from !== null && (notBefore === null || !from.isBefore(notBefore))) {
                this.posts.save(post.refreshed(post.kind(), from.plus(days), now));
            }
        }
    }
}
