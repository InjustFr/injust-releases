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

interface EpisodeChange {
    readonly offset: number;
    readonly shift: number;
    readonly delta: number;
    readonly replaced: ReadonlyMap<number, number>;
    readonly after: readonly number[];
}

const replacedDays = (before: readonly number[], after: readonly number[]): Map<number, number> => {
    const added = after.filter((day) => !before.includes(day));
    const replaced = new Map<number, number>();
    for (const day of before.filter((old) => !after.includes(old))) {
        const [nearest] = added.sort((a, b) => Math.abs(a - day) - Math.abs(b - day));
        if (nearest !== undefined) {
            replaced.set(day, nearest);
            added.shift();
        }
    }
    return replaced;
};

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
            const daysOf = (): number[] => series.videos().map((video) => video.day);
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
            if (before.several || series.hasSeveralVideos()) {
                const first = series.cadence()?.first;
                let delta = 0;
                if (series.everyDays() === before.everyDays && before.first !== undefined && first !== undefined) {
                    const next = (day: Day): number => (today.daysUntil(day) + SERIES_DAY_RANGE * before.everyDays) % before.everyDays;
                    delta = next(first) - next(before.first.plus(offset));
                }
                const shift = series.everyDays() === before.everyDays ? offset : 0;
                const after = daysOf();
                const replaced = replacedDays(
                    before.days.map((day) => day - offset),
                    after,
                );
                this.moveEpisodes(series.id(), { offset, shift, delta, replaced, after }, today, now);
            }
            this.series.save(series);
        });
        return this.show.handle();
    }

    private moveEpisodes(seriesId: Id<'Series'>, change: EpisodeChange, today: Day, now: Instant): void {
        for (const post of this.posts.all().filter((row) => row.slot()?.seriesId() === seriesId)) {
            const from = post.episodeFrom();
            const slot = post.coversDay() ?? post.slot()?.episodeDay() ?? null;
            if (from === null || slot === null) {
                continue;
            }
            const moved = from.plus(change.shift + (from.isBefore(today) ? 0 : change.delta));
            const day = from.plus(change.offset).daysUntil(slot) + 1;
            const video = post.isBlank() ? undefined : (change.replaced.get(day) ?? (change.after.includes(day) ? day : undefined));
            const covered = video === undefined ? undefined : moved.plus(video - 1);
            const next = post.refreshed(post.kind(), moved, now);
            const changed = covered === undefined || covered.equals(slot) ? next : next.covering(covered, now);
            if (changed !== post) {
                this.posts.save(changed);
            }
        }
    }
}
