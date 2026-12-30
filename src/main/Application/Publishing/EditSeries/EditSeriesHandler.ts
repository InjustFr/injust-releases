import type { SeriesListView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../../Domain/Publishing/Exception/SeriesNameTaken';
import { SeriesVideosFeedRhythm } from '../../../Domain/Publishing/Exception/SeriesVideosFeedRhythm';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesVideo } from '../../../Domain/Publishing/Series';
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
    readonly everyDays: number;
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

const reframed = (before: readonly SeriesVideo[], after: readonly SeriesVideo[], days: number): boolean =>
    before.some((old) =>
        after.some((video) => (video.kind === old.kind || before.length !== after.length) && old.day - video.day === days),
    );

const sameVideos = (before: readonly SeriesVideo[], after: readonly SeriesVideo[]): boolean =>
    before.length === after.length && before.every((old) => after.some((video) => video.day === old.day && video.kind === old.kind));

const nearest = (days: number, everyDays: number): number => {
    const residue = ((days % everyDays) + everyDays) % everyDays;
    const past = residue * 2 > everyDays || (residue * 2 === everyDays && days < 0);
    return past ? residue - everyDays : residue;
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
            const before = {
                first: series.cadence()?.first,
                everyDays: series.everyDays(),
                several: series.hasSeveralVideos(),
                videos: series.videos(),
            };
            let offset = series.describe(command.fields, now);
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
                const videos = series.videos();
                const everyDays = series.everyDays();
                let delta = 0;
                if (everyDays === before.everyDays && before.first !== undefined && first !== undefined) {
                    const moved = before.first.daysUntil(first);
                    if (!sameVideos(before.videos, videos) && Math.abs(moved) < everyDays && reframed(before.videos, videos, moved)) {
                        offset = moved;
                    } else {
                        delta = nearest(moved - offset, everyDays);
                    }
                }
                const shift = everyDays === before.everyDays ? offset : 0;
                const after = videos.map((video) => video.day);
                const replaced = replacedDays(
                    before.videos.map((video) => video.day - offset),
                    after,
                );
                this.moveEpisodes(series.id(), { everyDays, offset, shift, delta, replaced, after }, today, now);
            }
            this.series.save(series);
        });
        return this.show.handle();
    }

    private moveEpisodes(seriesId: Id<'Series'>, change: EpisodeChange, today: Day, now: Instant): void {
        const rows = this.posts.all().filter((row) => row.slot()?.seriesId() === seriesId);
        const movesBy = (delta: number) =>
            rows.flatMap((post) => {
                const from = post.episodeFrom();
                const slot = post.coversDay() ?? post.slot()?.episodeDay() ?? null;
                if (from === null || slot === null) {
                    return [];
                }
                const started = from.isBefore(today);
                const moved = from.plus(change.shift + (started ? 0 : delta));
                const day = from.plus(change.offset).daysUntil(slot) + 1;
                const video = post.isBlank() ? undefined : (change.replaced.get(day) ?? (change.after.includes(day) ? day : undefined));
                const covered = video === undefined ? undefined : moved.plus(video - 1);
                const pushedBack = !started && !post.day().isBefore(today) && covered?.isBefore(today) === true;
                return [{ post, slot, moved, covered, pushedBack }];
            });
        let moves = movesBy(change.delta);
        if (change.delta < 0 && moves.some((move) => move.pushedBack)) {
            moves = movesBy(change.delta + change.everyDays);
        }
        for (const { post, slot, moved, covered } of moves) {
            const next = post.refreshed(post.kind(), moved, now);
            const changed = covered === undefined || covered.equals(slot) ? next : next.covering(covered, now);
            if (changed !== post) {
                this.posts.save(changed);
            }
        }
    }
}
