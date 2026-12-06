import type { Release } from '../Catalog/Release';
import { ReleaseOrder } from '../Catalog/ReleaseOrder';
import { Plan } from '../Planning/Plan';
import type { PublishingSettings } from '../Preferences/PublishingSettings';
import { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { WorkStatus, WorkStatuses } from '../Shared/WorkStatus';
import type { Song } from '../Studio/Song';
import { Campaigns } from './Campaigns';
import { Episodes } from './Episodes';
import type { ClipFacts } from './ClipSources';
import { Footage } from './Footage';
import { FootageStock } from './FootageStock';
import type { PlannedPost } from './PlannedPost';
import type { Post } from './Post';
import { PostKey } from './PostKey';
import { PostOrigin } from './PostOrigin';
import type { PromotionPhase } from './PromotionPhase';
import { PromotionPhases } from './PromotionPhases';
import { PromotionTimeline } from './PromotionTimeline';
import { RHYTHM_IN_RELEASE_WEEKS_FROM } from './PublishingConstants';
import { PublishingPlan } from './PublishingPlan';
import { ReleaseWeek, type WeekPost } from './ReleaseWeek';
import { RhythmGrid, type Absorber } from './RhythmGrid';
import { Rotation } from './Rotation';
import type { Series } from './Series';
import type { SongPromotion } from './SongPromotion';
import { StepPosts, type StepPost } from './StepPosts';
import { VideoProgress } from './VideoProgress';
import type { WeekMoment } from './WeekMoment';

export interface PlannerInput {
    readonly today: Day;
    readonly until: Day;
    readonly zone: string;
    readonly settings: PublishingSettings;
    readonly releases: readonly Release[];
    readonly plans: ReadonlyMap<string, Plan>;
    readonly songs: readonly Song[];
    readonly promotions: ReadonlyMap<string, SongPromotion>;
    readonly records: readonly Post[];
    readonly clips: readonly ClipFacts[];
    readonly series: readonly Series[];
    readonly rhythmSeriesId: Id<'Series'> | null;
}

type PostDraft = Omit<PlannedPost, 'clipIds' | 'stockLeft' | 'episode'>;

interface Event {
    readonly key: PostKey;
    readonly origin: PostOrigin;
    readonly day: Day;
    readonly moment: WeekMoment | null;
    readonly songId: Id<'Song'> | null;
    readonly release: Release | null;
    readonly stepPost: StepPost | null;
    readonly series: Series | null;
}

interface EpisodeSlot {
    readonly series: Series;
    readonly order: number;
    readonly day: Day;
    readonly key: PostKey;
}

const bySeries = (a: Series, b: Series): number =>
    a.createdAt().epochMs() - b.createdAt().epochMs() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);

const byRecord = (a: Post, b: Post): number =>
    a.createdAt().epochMs() - b.createdAt().epochMs() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);

const push = <K, V>(map: Map<K, V[]>, key: K, value: V): void => {
    const list = map.get(key);
    if (list === undefined) {
        map.set(key, [value]);
    } else {
        list.push(value);
    }
};

const EPISODE_POSITION = 10_000;

const earliest = (days: readonly Day[]): Day | null =>
    days.reduce<Day | null>((min, day) => (min === null || day.isBefore(min) ? day : min), null);

export const PublishingPlanner = {
    plan(input: PlannerInput): PublishingPlan {
        const { settings, zone, until } = input;
        const releases = [...input.releases].sort(ReleaseOrder.byDate);
        const planOf = (release: Release): Plan => input.plans.get(release.id()) ?? Plan.empty(release.id());
        const songReleases = new Map<string, Release[]>();
        for (const release of releases) {
            for (const songId of release.songIds()) {
                push(songReleases, songId, release);
            }
        }
        const releasesOf = (songId: Id<'Song'>): readonly Release[] => songReleases.get(songId) ?? [];
        const timelines = new Map<string, PromotionTimeline>(
            input.songs.map((song) => {
                const shelvedAt = song.shelvedAt();
                return [
                    song.id(),
                    PromotionTimeline.of(
                        input.promotions.get(song.id())?.marks() ?? [],
                        Campaigns.startsOf(releasesOf(song.id()), planOf, zone),
                        shelvedAt === null ? null : Day.at(shelvedAt, zone),
                    ),
                ];
            }),
        );
        const isActive = (songId: Id<'Song'>, day: Day): boolean => timelines.get(songId)?.isActive(day) === true;
        const phaseCache = new Map<string, PromotionPhase>();
        const phaseOf = (songId: Id<'Song'>, day: Day): PromotionPhase => {
            const cacheKey = `${songId}:${String(day.epochDays())}`;
            let phase = phaseCache.get(cacheKey);
            if (phase === undefined) {
                phase = PromotionPhases.phaseOf(releasesOf(songId), day);
                phaseCache.set(cacheKey, phase);
            }
            return phase;
        };
        const newSongs = new Map<string, Id<'Song'>[]>(releases.map((release) => [release.id(), ReleaseWeek.newSongs(release, releases)]));
        const focusOf = (release: Release): Id<'Song'> | null => newSongs.get(release.id())?.[0] ?? null;
        const songReleasePlans = (songId: Id<'Song'>): { release: Release; plan: Plan }[] =>
            releasesOf(songId).map((release) => ({ release, plan: planOf(release) }));
        const footage = new Footage(songReleasePlans, input.today, zone);

        const weekReleases = releases.filter((release) => ReleaseWeek.hasWeek(release, planOf(release), settings));
        const weekPosts = ReleaseWeek.kept(
            weekReleases.flatMap((release) => ReleaseWeek.postsOf(release, newSongs.get(release.id()) ?? [], settings)),
        );
        const weekDays = new Map(weekPosts.map((post) => [post.key.toString(), post.day]));
        const quiet = new Set(
            weekReleases
                .flatMap((release) => ReleaseWeek.postDays(release, settings))
                .filter((day) => day.isBefore(RHYTHM_IN_RELEASE_WEEKS_FROM))
                .map((day) => day.epochDays()),
        );
        const stepPosts = releases.flatMap((release) => StepPosts.postsOf(release, planOf(release), zone)).sort(StepPosts.compare);

        const records = [...input.records].sort(byRecord);
        const recordBySlot = new Map<string, Post>();
        for (const record of records) {
            const slot = record.slot();
            if (slot !== null) {
                recordBySlot.set(slot.toString(), record);
            }
        }
        const seriesList = [...input.series].sort(bySeries);
        const rhythmSeries = seriesList.find((series) => series.id() === input.rhythmSeriesId) ?? null;
        const episodeSlots: EpisodeSlot[] = seriesList.flatMap((series, order) =>
            series
                .slots(until, (day) => recordBySlot.get(PostKey.episode(series.id(), day).toString())?.status() === WorkStatus.Skipped)
                .map((day) => ({ series, order, day, key: PostKey.episode(series.id(), day) })),
        );
        const keptClosed = (record: Post): boolean => {
            const slot = record.slot();
            const slotDay = slot === null ? undefined : weekDays.get(slot.toString());
            return record.staysOnItsDay() && slotDay !== undefined && !slotDay.equals(record.day());
        };

        const firstActive = earliest([...timelines.values()].flatMap((timeline) => timeline.firstStart() ?? []));
        const start = earliest([
            ...(firstActive === null ? [] : [firstActive]),
            ...weekPosts.map((post) => post.day),
            ...stepPosts.map((post) => post.day),
            ...episodeSlots.map((slot) => slot.day),
            ...records.map((record) => record.day()),
        ]);
        if (start === null) {
            return new PublishingPlan([], new Map(), { footage, timelines, releasesOf, phaseOf, focusOf, weekReleases });
        }

        const firstDay = earliest([start, ...stepPosts.map((post) => post.day), ...episodeSlots.map((slot) => slot.day)]) ?? start;
        const grid = RhythmGrid.days(firstDay.plus(-settings.everyOn(firstDay)), until, settings).filter(
            (day) => !quiet.has(day.epochDays()),
        );
        const absorbers: Absorber[] = [
            ...stepPosts.map((post) => ({ day: post.day, position: post.step.position(), id: post.step.id() })),
            ...records.filter(keptClosed).map((record) => ({ day: record.day(), position: -1, id: record.id() })),
            ...episodeSlots.map((slot) => ({ day: slot.day, position: EPISODE_POSITION + slot.order, id: slot.series.id() })),
        ];
        const rhythmRecord = (day: Day): Post | null => recordBySlot.get(PostKey.rhythm(day).toString()) ?? null;
        const pushable = (record: Post | null): record is Post => record !== null && record.isOpen() && !record.isMoved();
        const absorbed = RhythmGrid.absorbed(grid, absorbers, settings, (day) => {
            const record = rhythmRecord(day);
            return record !== null && !record.isOpen() && !record.isMoved();
        });
        const songIds = input.songs.map((song) => song.id());
        const rhythmDays = new Set(
            grid
                .filter((day) => !absorbed.has(day.epochDays()) && songIds.some((songId) => isActive(songId, day)))
                .map((day) => day.epochDays()),
        );

        const generated = new Map<string, Day>([
            ...weekDays,
            ...episodeSlots.map((slot): [string, Day] => [slot.key.toString(), slot.day]),
        ]);
        const rhythmKeys = new Map<number, PostKey>();
        const pushed: Post[] = [];
        for (const day of grid) {
            const own = rhythmRecord(day);
            const movedAway = own?.isMoved() === true;
            if (movedAway) {
                generated.set(PostKey.rhythm(day).toString(), day);
            }
            if (absorbed.has(day.epochDays())) {
                if (pushable(own)) {
                    pushed.push(own);
                }
                continue;
            }
            if (!rhythmDays.has(day.epochDays())) {
                continue;
            }
            const next = own === null || movedAway || pushable(own) ? pushed.shift() : undefined;
            if (next === undefined) {
                rhythmKeys.set(day.epochDays(), PostKey.rhythm(day));
                generated.set(PostKey.rhythm(day).toString(), day);
                continue;
            }
            if (pushable(own)) {
                pushed.push(own);
            }
            rhythmKeys.set(day.epochDays(), next.key());
            generated.set(next.key().toString(), day);
        }

        const known = new Set<string>([
            ...generated.keys(),
            ...stepPosts.map((post) => PostKey.step(post.step.id()).toString()),
            ...records.map((record) => record.key().toString()),
        ]);
        const picked = (clip: ClipFacts): boolean => clip.postKey !== null && known.has(clip.postKey.toString());
        const picks = new Map<string, Id<'FileLink'>[]>();
        for (const clip of input.clips) {
            if (clip.postKey !== null && picked(clip)) {
                push(picks, clip.postKey.toString(), clip.linkId);
            }
        }
        const stock = FootageStock.of(input.clips, picked);

        const weekByDay = new Map<number, WeekPost[]>();
        for (const post of weekPosts) {
            push(weekByDay, post.day.epochDays(), post);
        }
        const stepsByDay = new Map<number, StepPost[]>();
        for (const post of stepPosts) {
            push(stepsByDay, post.day.epochDays(), post);
        }
        const episodesByDay = new Map<number, EpisodeSlot[]>();
        for (const slot of episodeSlots) {
            push(episodesByDay, slot.day.epochDays(), slot);
        }
        const recordsByDay = new Map<number, Post[]>();
        for (const record of records) {
            push(recordsByDay, record.day().epochDays(), record);
        }

        const inReleaseWeekOf = (post: StepPost): Release | null =>
            weekReleases.find((other) => other.id() !== post.release.id() && ReleaseWeek.hasPostsOn(other, post.day, settings)) ?? null;

        const rotation = new Rotation(input.songs, {
            isActive,
            activeSince: (songId, day) => timelines.get(songId)?.activeSince(day) ?? null,
            phaseOf,
            newest: (songId) =>
                releasesOf(songId).reduce<Day | null>((max, release) => {
                    const releaseOn = release.releaseOn();
                    return releaseOn !== null && (max === null || releaseOn.isAfter(max)) ? releaseOn : max;
                }, null),
        });

        const posts: PlannedPost[] = [];
        const emit = (draft: PostDraft): void => {
            const clipIds = picks.get(draft.key.toString()) ?? [];
            const { songId } = draft;
            const stockLeft = songId !== null && stock.governs(songId, draft.day) ? Math.max(0, stock.left(songId, draft.day)) : null;
            if (songId !== null) {
                rotation.record(draft.day, songId);
                stock.record(draft.day, songId, clipIds.length > 0);
            }
            const progress = draft.progress === VideoProgress.Unshot && clipIds.length > 0 ? VideoProgress.Shot : draft.progress;
            posts.push({ ...draft, clipIds, stockLeft, progress, episode: null });
        };

        for (let day = start; !day.isAfter(until); day = day.plus(1)) {
            const epoch = day.epochDays();
            const events: Event[] = [
                ...(weekByDay.get(epoch) ?? []).map((post): Event => ({
                    key: post.key,
                    origin: PostOrigin.Week,
                    day,
                    moment: post.moment,
                    songId: post.songId,
                    release: post.release,
                    stepPost: null,
                    series: null,
                })),
                ...(stepsByDay.get(epoch) ?? []).map((post): Event => ({
                    key: PostKey.step(post.step.id()),
                    origin: PostOrigin.Step,
                    day,
                    moment: null,
                    songId: focusOf(post.release),
                    release: post.release,
                    stepPost: post,
                    series: null,
                })),
                ...[...(episodesByDay.get(epoch) ?? [])]
                    .sort((a, b) => a.order - b.order)
                    .map((slot): Event => ({
                        key: slot.key,
                        origin: PostOrigin.Episode,
                        day,
                        moment: null,
                        songId: null,
                        release: null,
                        stepPost: null,
                        series: slot.series,
                    })),
                ...(rhythmKeys.has(epoch)
                    ? [
                          {
                              key: rhythmKeys.get(epoch) ?? PostKey.rhythm(day),
                              origin: PostOrigin.Rhythm,
                              day,
                              moment: null,
                              songId: null,
                              release: null,
                              stepPost: null,
                              series: null,
                          },
                      ]
                    : []),
            ];
            for (const event of events) {
                const record = recordBySlot.get(event.key.toString()) ?? null;
                if (
                    event.stepPost === null &&
                    record !== null &&
                    (record.isMoved() || (record.staysOnItsDay() && !record.day().equals(event.day)))
                ) {
                    continue;
                }
                if (event.stepPost === null && record !== null) {
                    emit(fromRecord(record, { origin: event.origin, day, moment: event.moment, release: event.release, plannedDay: null }));
                    continue;
                }
                if (event.stepPost !== null) {
                    const { step } = event.stepPost;
                    emit({
                        key: event.key,
                        origin: PostOrigin.Step,
                        day,
                        moment: null,
                        songId: record === null ? event.songId : record.songId(),
                        kind: record?.kind() ?? event.stepPost.kind,
                        title: step.title(),
                        notes: step.notes(),
                        release: event.release,
                        step,
                        status: step.status(),
                        completedAt: step.completedAt(),
                        progress: record?.progress() ?? VideoProgress.Unshot,
                        record,
                        moved: false,
                        plannedDay: null,
                        outOfPlan: false,
                        inReleaseWeekOf: inReleaseWeekOf(event.stepPost),
                        seriesId: record?.seriesId() ?? null,
                    });
                    continue;
                }
                const series = event.series ?? rhythmSeries;
                const songId = event.series === null || event.series.featuresSongs() ? (event.songId ?? rotation.choose(day)) : null;
                if (songId === null && event.series === null) {
                    continue;
                }
                emit({
                    key: event.key,
                    origin: event.origin,
                    day,
                    moment: event.moment,
                    songId,
                    kind: series?.kind() ?? null,
                    title: null,
                    notes: null,
                    release: event.release,
                    step: null,
                    status: WorkStatus.Todo,
                    completedAt: null,
                    progress: VideoProgress.Unshot,
                    record: null,
                    moved: false,
                    plannedDay: null,
                    outOfPlan: false,
                    inReleaseWeekOf: null,
                    seriesId: series?.id() ?? null,
                });
            }
            for (const record of recordsByDay.get(epoch) ?? []) {
                const slot = record.slot();
                const slotKey = slot?.toString() ?? '';
                if (slot?.isStep() === true || (slot !== null && !record.isMoved() && generated.has(slotKey) && !keptClosed(record))) {
                    continue;
                }
                const outOfPlan = slot !== null && !generated.has(slotKey);
                const weekRelease = slot?.releaseId() ?? null;
                emit(
                    fromRecord(record, {
                        origin: slot === null ? PostOrigin.Added : slot.origin,
                        day,
                        moment: null,
                        release: weekRelease === null ? null : (releases.find((release) => release.id() === weekRelease) ?? null),
                        plannedDay: record.isMoved() ? (generated.get(slotKey) ?? null) : null,
                        outOfPlan,
                    }),
                );
            }
        }
        return new PublishingPlan(
            Episodes.numbered(posts),
            generated,
            { footage, timelines, releasesOf, phaseOf, focusOf, weekReleases },
            known,
        );
    },
};

interface RecordPlace {
    readonly origin: PostOrigin;
    readonly day: Day;
    readonly moment: WeekMoment | null;
    readonly release: Release | null;
    readonly plannedDay: Day | null;
    readonly outOfPlan?: boolean;
}

function fromRecord(record: Post, place: RecordPlace): PostDraft {
    const completedAt: Instant | null = record.completedAt();
    return {
        key: record.key(),
        origin: place.origin,
        day: place.day,
        moment: place.moment,
        songId: record.songId(),
        kind: record.kind(),
        title: record.title(),
        notes: record.notes(),
        release: place.release,
        step: null,
        status: record.status(),
        completedAt: WorkStatuses.isClosed(record.status()) ? completedAt : null,
        progress: record.progress(),
        record,
        moved: record.isMoved(),
        plannedDay: place.plannedDay,
        outOfPlan: place.outOfPlan ?? false,
        inReleaseWeekOf: null,
        seriesId: record.seriesId(),
    };
}
