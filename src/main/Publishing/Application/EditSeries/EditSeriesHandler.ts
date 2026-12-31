import type { SeriesChangeView } from '../../../../contract/views';
import { SeriesNameTaken } from '../../Domain/Exception/SeriesNameTaken';
import { SeriesVideosFeedRhythm } from '../../Domain/Exception/SeriesVideosFeedRhythm';
import type { PostRepository } from '../../Domain/PostRepository';
import type { SeriesVideo } from '../../Domain/Series';
import { SeriesCadence } from '../../Domain/SeriesCadence';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SeriesShifts } from '../SeriesShifts';
import type { ShowSeriesHandler } from '../ShowSeries/ShowSeriesHandler';
import type { EditSeries } from './EditSeries';

interface Regrid {
    readonly from: Day;
    readonly to: Day;
    readonly every: number;
}

interface EpisodeChange {
    readonly everyDays: number;
    readonly offset: number;
    readonly delta: number;
    readonly regrid: Regrid | null;
    readonly replaced: ReadonlyMap<number, number>;
    readonly after: readonly number[];
}

const SAME_VIDEO: readonly ((old: SeriesVideo, video: SeriesVideo) => boolean)[] = [
    (old, video) => old.day === video.day && old.kind === video.kind,
    (old, video) => old.kind !== null && old.kind === video.kind,
    (old, video) => old.day === video.day,
    () => true,
];

const replacedDays = (before: readonly SeriesVideo[], after: readonly SeriesVideo[]): Map<number, number> => {
    const replaced = new Map<number, number>();
    const taken = new Set<number>();
    for (const same of SAME_VIDEO) {
        const pairs = before
            .flatMap((old) => after.filter((video) => same(old, video)).map((video) => ({ old: old.day, day: video.day })))
            .sort((a, b) => Math.abs(a.old - a.day) - Math.abs(b.old - b.day));
        for (const { old, day } of pairs) {
            if (!replaced.has(old) && !taken.has(day)) {
                replaced.set(old, day);
                taken.add(day);
            }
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
        private readonly shifts: SeriesShifts,
    ) {}

    handle(command: EditSeries): SeriesChangeView {
        const now = this.today.now();
        const days = this.transaction.run(() =>
            this.shifts.around(command.seriesId, command.days, now, () => {
                this.edit(command, now);
            }),
        );
        return { ...this.show.handle(), days };
    }

    private edit(command: EditSeries, now: Instant): void {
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
            let regrid: Regrid | null = null;
            if (before.first !== undefined && first !== undefined) {
                const moved = before.first.daysUntil(first);
                const kept = everyDays === before.everyDays;
                if (
                    (kept || offset === 0) &&
                    !sameVideos(before.videos, videos) &&
                    Math.abs(moved) < before.everyDays &&
                    reframed(before.videos, videos, moved)
                ) {
                    offset = moved;
                } else if (kept) {
                    delta = nearest(moved - offset, everyDays);
                }
                if (!kept && (offset !== 0 || (before.several && series.hasSeveralVideos()))) {
                    const yesterday = today.plus(-1);
                    regrid = {
                        from: SeriesCadence.nextAfter({ first: before.first, everyDays: before.everyDays }, yesterday),
                        to: SeriesCadence.nextAfter({ first, everyDays }, yesterday),
                        every: before.everyDays,
                    };
                }
            }
            const after = videos.map((video) => video.day);
            const replaced = replacedDays(
                before.videos.map((video) => ({ ...video, day: video.day - offset })),
                videos,
            );
            this.moveEpisodes(series.id(), { everyDays, offset, delta, regrid, replaced, after }, today, now);
        }
        this.series.save(series);
    }

    private moveEpisodes(seriesId: Id<'Series'>, change: EpisodeChange, today: Day, now: Instant): void {
        const rows = this.posts.all().filter((row) => row.slot()?.seriesId() === seriesId);
        const onGrid = ({ from: first, every }: Regrid, from: Day): boolean => !from.isBefore(first) && first.daysUntil(from) % every === 0;
        const coming = rows.flatMap((post) => {
            const from = post.episodeFrom();
            return post.isBlank() || from === null || from.isBefore(today) ? [] : [from];
        });
        const regrid = coming.every((from) => change.regrid !== null && onGrid(change.regrid, from)) ? change.regrid : null;
        const floor = rows.reduce((latest, post) => {
            const from = post.episodeFrom();
            const landed = from?.isBefore(today) ? from.plus(change.offset) : latest;
            return landed.isAfter(latest) ? landed : latest;
        }, today.plus(-1));
        const firstFree = regrid && SeriesCadence.nextAfter({ first: regrid.to, everyDays: change.everyDays }, floor);
        const startOf = (from: Day, delta: number, blank: boolean): Day => {
            if (from.isBefore(today)) {
                return from.plus(change.offset);
            }
            if (blank || regrid === null || firstFree === null) {
                return from.plus(change.offset + delta);
            }
            return firstFree.plus((regrid.from.daysUntil(from) / regrid.every) * change.everyDays);
        };
        const movesBy = (delta: number) =>
            rows.flatMap((post) => {
                const from = post.episodeFrom();
                const slot = post.coversDay() ?? post.slot()?.episodeDay() ?? null;
                if (from === null || slot === null) {
                    return [];
                }
                const started = from.isBefore(today);
                const moved = startOf(from, delta, post.isBlank());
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
