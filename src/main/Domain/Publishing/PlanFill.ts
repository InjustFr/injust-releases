import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { PlanFacts, type PlanInput } from './PlanFacts';
import { Post } from './Post';
import { PostKey } from './PostKey';
import { PostOrigin } from './PostOrigin';
import type { Series } from './Series';
import { SeriesCadence } from './SeriesCadence';
import { PILOT_EPISODES } from './SeriesConstants';
import { SeriesState, SeriesStates } from './SeriesState';
import { WorkStatus } from '../Shared/WorkStatus';

export interface FillInput extends PlanInput {
    readonly now: Instant;
    readonly newId: () => Id<'Post'>;
}

export interface FillResult {
    readonly create: readonly Post[];
    readonly save: readonly Post[];
    readonly remove: readonly Id<'Post'>[];
}

class Rows {
    private readonly byId = new Map<Id<'Post'>, Post>();
    private readonly created = new Set<Id<'Post'>>();
    private readonly saved = new Set<Id<'Post'>>();
    private readonly removed = new Set<Id<'Post'>>();

    constructor(posts: readonly Post[]) {
        for (const post of posts) {
            this.byId.set(post.id(), post);
        }
    }

    all(): Post[] {
        return [...this.byId.values()];
    }

    add(post: Post): void {
        this.byId.set(post.id(), post);
        this.created.add(post.id());
    }

    save(post: Post): void {
        if (this.byId.get(post.id()) !== post) {
            this.byId.set(post.id(), post);
            if (!this.created.has(post.id())) {
                this.saved.add(post.id());
            }
        }
    }

    remove(post: Post): void {
        this.byId.delete(post.id());
        if (!this.created.delete(post.id())) {
            this.saved.delete(post.id());
            this.removed.add(post.id());
        }
    }

    result(): FillResult {
        const post = (id: Id<'Post'>): Post[] => {
            const found = this.byId.get(id);
            return found === undefined ? [] : [found];
        };
        return { create: [...this.created].flatMap(post), save: [...this.saved].flatMap(post), remove: [...this.removed] };
    }
}

const isRhythm = (post: Post): boolean => post.slot()?.origin === PostOrigin.Rhythm;
const isWeek = (post: Post): boolean => post.slot()?.origin === PostOrigin.Week;
const isStep = (post: Post): boolean => post.slot()?.isStep() === true;
const seriesOfEpisode = (post: Post): Id<'Series'> | null => post.slot()?.seriesId() ?? null;

const chronological = (a: Post, b: Post): number =>
    b.day().daysUntil(a.day()) || a.createdAt().epochMs() - b.createdAt().epochMs() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);

function makeWayForEpisodes(rows: Rows, { today, settings, now, matched }: FillInput): void {
    const epoch = (post: Post): number => post.day().epochDays();
    const stays = (post: Post): boolean => !post.isOpen() || matched.has(post.key().toString());
    const fromToday = rows.all().filter((post) => !post.day().isBefore(today));
    const episodes = fromToday.filter((post) => seriesOfEpisode(post) !== null);
    const episodeDays = new Set(episodes.filter((post) => post.status() !== WorkStatus.Skipped).map(epoch));
    const blocked = new Set(
        fromToday.filter((post) => seriesOfEpisode(post) !== null || post.isAdded() || (isRhythm(post) && stays(post))).map(epoch),
    );
    const videos = fromToday.filter((post) => isRhythm(post) && !stays(post) && !post.isBlank()).sort(chronological);
    const carried: Post[] = [];
    let next = 0;
    for (let day = today; next < videos.length || carried.length > 0; day = day.plus(1)) {
        const here: Post[] = [];
        for (let video = videos[next]; video?.day().equals(day); video = videos[++next]) {
            here.push(video);
        }
        if (episodeDays.has(day.epochDays())) {
            carried.push(...here);
        } else if (carried.length > 0 && (here.length > 0 || (settings.onGrid(day) && !blocked.has(day.epochDays())))) {
            carried.push(...here);
            const video = carried.shift();
            if (video !== undefined) {
                rows.save(video.shiftedTo(day, now));
            }
        }
    }
}

export const PlanFill = {
    run(input: FillInput): FillResult {
        const { today, until, settings, now } = input;
        const world = PlanFacts.of(input);
        const rows = new Rows(input.records);
        const rhythm = input.series.find((series) => series.id() === input.rhythmSeriesId) ?? null;
        const upcoming = (post: Post): boolean => post.isBlank() && !post.day().isBefore(today);
        const inRange = (day: Day): boolean => !day.isBefore(today) && !day.isAfter(until);
        const fill = (day: Day, songId: Id<'Song'> | null, series: Series | null) => ({
            day,
            songId,
            kind: series?.kind() ?? null,
            seriesId: series?.id() ?? null,
        });

        for (const series of input.series) {
            const cadence = series.cadence();
            const generates = SeriesStates.generates(series.state()) && cadence !== null && series.id() !== input.rhythmSeriesId;
            const videos = series.videos();
            const several = series.hasSeveralVideos();
            if (several && cadence !== null) {
                for (const post of rows.all().filter((row) => seriesOfEpisode(row) === series.id())) {
                    const day = post.slot()?.episodeDay() ?? null;
                    const video = day === null ? null : series.videoOn(day);
                    if (post.episodeFrom() === null && post.seriesId() === series.id() && day !== null && video !== null) {
                        rows.save(post.refreshed(post.kind(), day.plus(1 - video.day), now));
                    }
                }
            }
            const episodes = rows.all().filter((post) => seriesOfEpisode(post) === series.id());
            const settled = episodes.filter((post) => !upcoming(post));
            const settledKeys = new Set(settled.map((post) => post.key().toString()));
            const settledDays = new Set(several ? [] : settled.map((post) => post.day().epochDays()));
            const counted = new Set(
                settled
                    .filter((post) => post.seriesId() === series.id() && post.status() !== WorkStatus.Skipped)
                    .map((post) => post.episodeGroup()),
            );
            let missing = series.state() === SeriesState.Pilot ? PILOT_EPISODES - counted.size : Infinity;
            const slots = (generates ? videos : [])
                .flatMap((video) =>
                    cadence === null
                        ? []
                        : SeriesCadence.between(
                              { first: cadence.first.plus(video.day - 1), everyDays: cadence.everyDays },
                              today,
                              until,
                          ).map((slot) => ({ slot, from: slot.plus(1 - video.day), kind: video.kind })),
                )
                .sort((a, b) => b.from.daysUntil(a.from) || b.slot.daysUntil(a.slot));
            const wanted = new Map<string, (typeof slots)[number] & { key: PostKey }>();
            const opened = new Set<string>();
            for (const planned of slots) {
                const key = PostKey.episode(series.id(), planned.slot);
                const group = `${series.id()}:${planned.from.toString()}`;
                if (settledKeys.has(key.toString()) || settledDays.has(planned.slot.epochDays())) {
                    continue;
                }
                if (!counted.has(group) && !opened.has(group)) {
                    if (missing <= 0) {
                        continue;
                    }
                    opened.add(group);
                    missing -= 1;
                }
                wanted.set(key.toString(), { ...planned, key });
            }
            for (const post of settled) {
                const from = post.episodeFrom();
                const day = post.slot()?.episodeDay() ?? null;
                if (post.isBlank() || from === null || day === null || videos.some((video) => video.day === from.daysUntil(day) + 1)) {
                    continue;
                }
                const free = [...wanted].filter(
                    ([name, planned]) => planned.from.equals(from) && !rows.all().some((row) => row.key().toString() === name),
                );
                const rank = (planned: (typeof slots)[number]): number =>
                    (planned.kind === post.kind() ? 0 : (cadence?.everyDays ?? 0)) + Math.abs(day.daysUntil(planned.slot));
                const [dropped] = free.sort(([, a], [, b]) => rank(a) - rank(b));
                if (dropped !== undefined) {
                    wanted.delete(dropped[0]);
                }
            }
            for (const post of episodes.filter(upcoming)) {
                const planned = wanted.get(post.key().toString());
                if (planned === undefined) {
                    rows.remove(post);
                } else if (post.seriesId() === series.id()) {
                    rows.save(post.refreshed(planned.kind, several ? planned.from : post.episodeFrom(), now));
                }
            }
            for (const [name, { key, slot, from, kind }] of wanted) {
                const there = rows
                    .all()
                    .some(
                        (post) =>
                            post.key().toString() === name ||
                            (!several &&
                                seriesOfEpisode(post) === series.id() &&
                                post.seriesId() === series.id() &&
                                post.day().equals(slot)),
                    );
                if (!there) {
                    rows.add(Post.filled(input.newId(), key, { ...fill(slot, null, series), kind, episodeFrom: from }, now));
                }
            }
        }

        const weekWanted = new Map(world.weekPosts.filter((post) => inRange(post.day)).map((post) => [post.key.toString(), post]));
        for (const post of rows.all().filter((row) => isWeek(row) && upcoming(row))) {
            const wanted = weekWanted.get(post.key().toString());
            if (wanted === undefined) {
                rows.remove(post);
            } else {
                rows.save(post.refilled(fill(wanted.day, wanted.songId, rhythm), now));
            }
        }
        const haveWeek = new Set(
            rows
                .all()
                .filter(isWeek)
                .map((post) => post.key().toString()),
        );
        for (const [key, wanted] of weekWanted) {
            if (!haveWeek.has(key)) {
                rows.add(Post.filled(input.newId(), wanted.key, fill(wanted.day, wanted.songId, rhythm), now));
            }
        }

        makeWayForEpisodes(rows, input);

        const videoDays = new Set(world.stepPosts.map((post) => post.day.epochDays()));
        for (const post of rows.all()) {
            if (!isWeek(post) && !isStep(post) && !(isRhythm(post) && upcoming(post))) {
                videoDays.add(post.day().epochDays());
            }
        }
        for (const clip of input.clips) {
            const { postKey: key, songId } = clip;
            const day = key?.rhythmDay() ?? null;
            if (
                key !== null &&
                day !== null &&
                inRange(day) &&
                (songId === null || world.isActive(songId, day)) &&
                !videoDays.has(day.epochDays()) &&
                !rows.all().some((post) => post.key().equals(key))
            ) {
                rows.add(Post.fromSlot(input.newId(), key, fill(day, songId, rhythm), now));
                videoDays.add(day.epochDays());
            }
        }

        const hasSong = (day: Day): boolean => input.songs.some((song) => world.isActive(song.id(), day));
        const taken = new Set<number>();
        for (const post of rows
            .all()
            .filter((row) => isRhythm(row) && upcoming(row))
            .sort(chronological)) {
            const epoch = post.day().epochDays();
            if (
                post.day().isAfter(until) ||
                !settings.onGrid(post.day()) ||
                videoDays.has(epoch) ||
                taken.has(epoch) ||
                !hasSong(post.day())
            ) {
                rows.remove(post);
            } else {
                taken.add(epoch);
            }
        }
        for (let day = today; !day.isAfter(until); day = day.plus(1)) {
            if (settings.onGrid(day) && !videoDays.has(day.epochDays()) && !taken.has(day.epochDays()) && hasSong(day)) {
                const id = input.newId();
                rows.add(Post.filled(id, PostKey.rhythm(id), fill(day, null, rhythm), now));
            }
        }

        const rotation = world.rotation();
        const blank = rows.all().filter((post) => isRhythm(post) && upcoming(post));
        const days = new Map<number, { day: Day; fixed: Id<'Song'>[]; blank: Post[] }>();
        const at = (day: Day): { day: Day; fixed: Id<'Song'>[]; blank: Post[] } => {
            const found = days.get(day.epochDays()) ?? { day, fixed: [], blank: [] };
            days.set(day.epochDays(), found);
            return found;
        };
        for (const post of rows.all()) {
            const songId = post.songId();
            if (songId !== null && !blank.includes(post) && !isStep(post)) {
                at(post.day()).fixed.push(songId);
            }
        }
        for (const stepPost of world.stepPosts) {
            const record = rows.all().find((post) => post.key().equals(PostKey.step(stepPost.step.id())));
            const songId = record === undefined ? world.facts.focusOf(stepPost.release) : record.songId();
            if (songId !== null) {
                at(stepPost.day).fixed.push(songId);
            }
        }
        for (const post of blank) {
            at(post.day()).blank.push(post);
        }
        for (const entry of [...days.values()].sort((a, b) => b.day.daysUntil(a.day))) {
            for (const songId of entry.fixed) {
                rotation.record(entry.day, songId);
            }
            for (const post of entry.blank) {
                const songId = rotation.choose(entry.day);
                if (songId === null) {
                    rows.remove(post);
                    continue;
                }
                rotation.record(entry.day, songId);
                rows.save(post.refilled(fill(entry.day, songId, rhythm), now));
            }
        }
        return rows.result();
    },
};
