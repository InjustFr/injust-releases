import { Release } from '../../src/main/Domain/Catalog/Release';
import { ReleaseTone } from '../../src/main/Domain/Catalog/ReleaseTone';
import type { ReleaseType } from '../../src/main/Domain/Catalog/ReleaseType';
import { Plan } from '../../src/main/Domain/Planning/Plan';
import { legacyTemplate } from './ReleaseFixtures';
import type { StepKey } from '../../src/main/Domain/Planning/Template/StepKey';
import { PublishingSettings } from '../../src/main/Domain/Preferences/PublishingSettings';
import { ClipSource, type ClipFacts } from '../../src/main/Domain/Publishing/ClipSources';
import { Post } from '../../src/main/Domain/Publishing/Post';
import { PostKey, type WeekOffset } from '../../src/main/Domain/Publishing/PostKey';
import type { PostKind } from '../../src/main/Domain/Publishing/PostKind';
import { MarkType, type PromotionMark } from '../../src/main/Domain/Publishing/PromotionMark';
import type { PlanInput } from '../../src/main/Domain/Publishing/PlanFacts';
import { PlanFill } from '../../src/main/Domain/Publishing/PlanFill';
import { PlanReader } from '../../src/main/Domain/Publishing/PlanReader';
import type { PublishingPlan } from '../../src/main/Domain/Publishing/PublishingPlan';
import { Series, type SeriesVideo } from '../../src/main/Domain/Publishing/Series';
import { SeriesState } from '../../src/main/Domain/Publishing/SeriesState';
import { SongPromotion } from '../../src/main/Domain/Publishing/SongPromotion';
import { Day } from '../../src/main/Domain/Shared/Day';
import { newId, type Id } from '../../src/main/Domain/Shared/Id';
import { Instant } from '../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../src/main/Domain/Shared/WorkStatus';
import { DefaultStageTemplate } from '../../src/main/Domain/Studio/DefaultStageTemplate';
import { Song } from '../../src/main/Domain/Studio/Song';

export const ZONE = 'UTC';
export const SONG_NAMES = ['DM', 'LSFU', 'SNH', 'NGE', 'S4', 'S5', 'PS'] as const;
export type SongName = (typeof SONG_NAMES)[number];
export type ReleaseName = 'DMR' | 'EP' | 'LS' | 'PS';

const at = (day: string): Instant => Instant.of(`${day}T12:00:00Z`);

export interface StepState {
    readonly status: WorkStatus;
    readonly on?: string;
    readonly pinnedOn?: string;
}

export interface RecordSpec {
    readonly name: string;
    readonly slot: { release: ReleaseName; offset: WeekOffset; n: number } | { rhythm: string } | { episode: string; on: string } | null;
    readonly series?: string | null;
    readonly from?: string;
    readonly covers?: string;
    readonly day: string;
    readonly blank?: boolean;
    readonly song: SongName | null;
    readonly kind: PostKind | null;
    readonly status: WorkStatus;
    readonly title?: string | null;
    readonly notes?: string | null;
    readonly createdAt?: string;
}

export interface ClipSpec {
    readonly name: string;
    readonly song: SongName | null;
    readonly kind: PostKind | null;
    readonly step: { release: ReleaseName; key: StepKey } | null;
    readonly ready: string;
    readonly post?: { step: { release: ReleaseName; key: StepKey } } | { slot: string } | { record: string };
    readonly used?: string;
}

export interface SeriesSpec {
    readonly others?: readonly SeriesVideo[];
    readonly name: string;
    readonly first: string | null;
    readonly everyDays: number;
    readonly state?: SeriesState;
    readonly kind?: PostKind | null;
}

export interface WorldOptions {
    readonly today?: string;
    readonly until?: string;
    readonly epD?: string | null;
    readonly lsD?: string;
    readonly settings?: PublishingSettings;
    readonly marks?: readonly { song: SongName; day: string; mark: 'start' | 'stop' }[];
    readonly steps?: Partial<Record<ReleaseName, Partial<Record<StepKey, StepState>>>>;
    readonly shot?: boolean;
    readonly records?: readonly RecordSpec[];
    readonly epTracks?: readonly SongName[];
    readonly shelved?: Partial<Record<SongName, string>>;
    readonly extraSongs?: number;
    readonly clips?: readonly ClipSpec[];
    readonly series?: readonly SeriesSpec[];
    readonly rhythmSeries?: string;
}

export interface World {
    readonly input: PlanInput;
    readonly songs: Readonly<Record<SongName, Song>>;
    readonly releases: Readonly<Record<ReleaseName, Release>>;
    readonly plans: Readonly<Record<ReleaseName, Plan>>;
    readonly records: Readonly<Record<string, Post>>;
    readonly clips: readonly ClipFacts[];
    readonly series: Readonly<Record<string, Series>>;
    name(key: string): string;
    songName(id: string | null): string;
}

const fixedId = (prefix: number, n: number): string => `01K${String(prefix).padStart(3, '0')}${String(n).padStart(20, '0')}`;

export function buildWorld(options: WorldOptions = {}): World {
    const songs = Object.fromEntries(
        SONG_NAMES.map((name, index) => [
            name,
            Song.restore({
                ...Song.create(
                    fixedId(1, index) as Id<'Song'>,
                    name,
                    DefaultStageTemplate,
                    Instant.ofEpochMs(1_700_000_000_000 + index * 1000),
                ).toState(),
                shelvedAt: options.shelved?.[name] === undefined ? null : at(options.shelved[name] ?? ''),
            }),
        ]),
    ) as Record<SongName, Song>;
    const shot = options.shot === true;
    const defaults: Partial<Record<ReleaseName, Partial<Record<StepKey, StepState>>>> = {
        EP: shot ? { video_shoot: { status: WorkStatus.Done, on: '2027-08-13' } } : {},
        LS: {
            video_shoot: { status: WorkStatus.Done, on: '2027-06-26' },
            photo_shoot: { status: WorkStatus.Done, on: '2027-06-26' },
            ...(shot ? { post_release_shoot: { status: WorkStatus.Done, on: '2027-08-13' } } : {}),
        },
        PS: shot ? { video_shoot: { status: WorkStatus.Done, on: '2027-07-23' } } : {},
    };
    const specs: [ReleaseName, string, ReleaseType, string | null, readonly SongName[], boolean][] = [
        ['DMR', 'Darkest Memories', 'single', '2023-03-10', ['DM'], false],
        [
            'EP',
            'Untitled EP',
            'ep',
            options.epD === undefined ? '2027-09-17' : options.epD,
            options.epTracks ?? ['LSFU', 'SNH', 'NGE', 'S4', 'S5'],
            true,
        ],
        ['LS', 'Life’s So Fucked Up', 'single', options.lsD ?? '2027-07-30', ['LSFU'], true],
        ['PS', 'Paper Saints', 'single', '2027-08-27', ['PS'], true],
    ];
    const releases = {} as Record<ReleaseName, Release>;
    const plans = {} as Record<ReleaseName, Plan>;
    specs.forEach(([name, title, type, releaseOn, tracks, planned], index) => {
        const created = Instant.ofEpochMs(1_700_000_000_000 + index * 1000);
        const release = Release.create(
            fixedId(2, index) as Id<'Release'>,
            title,
            type,
            releaseOn === null ? null : Day.of(releaseOn),
            ReleaseTone.Berry,
            created,
        );
        for (const songName of tracks) {
            release.addTrack(songs[songName], created);
        }
        releases[name] = release;
        const generated = planned ? Plan.generate(release.id(), legacyTemplate(type), created) : Plan.empty(release.id());
        const changes = { ...defaults[name], ...options.steps?.[name] };
        const data = generated.toState();
        plans[name] = Plan.restore({
            ...data,
            steps: data.steps.map((step, position) => {
                const change = step.key === null ? undefined : changes[step.key];
                return {
                    ...step,
                    id: fixedId(3 + index, position) as Id<'PlanStep'>,
                    ...(change === undefined
                        ? {}
                        : {
                              status: change.status,
                              completedAt: change.on === undefined ? null : at(change.on),
                              pinnedOn: change.pinnedOn === undefined ? step.pinnedOn : Day.of(change.pinnedOn),
                          }),
                };
            }),
        });
    });
    const promotions = new Map<string, SongPromotion>();
    const marks = [{ song: 'DM' as SongName, day: '2027-06-07', mark: 'start' as const }, ...(options.marks ?? [])];
    marks.forEach((mark, index) => {
        const songId = songs[mark.song].id();
        const list: PromotionMark[] = [
            ...(promotions.get(songId)?.marks() ?? []),
            {
                id: fixedId(9, index) as Id<'PromotionMark'>,
                day: Day.of(mark.day),
                mark: mark.mark === 'start' ? MarkType.Start : MarkType.Stop,
                createdAt: Instant.ofEpochMs(1_700_000_000_000 + index),
            },
        ];
        promotions.set(songId, SongPromotion.of(songId, list));
    });
    const series: Record<string, Series> = {};
    (options.series ?? []).forEach((spec, index) => {
        const created = Instant.ofEpochMs(1_700_200_000_000 + index);
        series[spec.name] = Series.restore({
            videosPerShoot: 1,
            id: fixedId(10, index) as Id<'Series'>,
            name: spec.name,
            premise: null,
            rules: null,
            kind: spec.kind ?? null,
            others: spec.others ?? [],
            state: spec.state ?? SeriesState.Active,
            everyDays: spec.everyDays,
            firstOn: spec.first === null ? null : Day.of(spec.first),
            stateBeforeRhythm: null,
            createdAt: created,
            updatedAt: created,
        });
    });
    const seriesId = (name: string): Id<'Series'> => {
        const found = series[name];
        if (found === undefined) {
            throw new Error(`No series ${name}`);
        }
        return found.id();
    };
    const records: Record<string, Post> = {};
    (options.records ?? []).forEach((spec, index) => {
        const slot =
            spec.slot === null
                ? null
                : 'rhythm' in spec.slot
                  ? PostKey.parse(`r:${spec.slot.rhythm}`)
                  : 'episode' in spec.slot
                    ? PostKey.episode(seriesId(spec.slot.episode), Day.of(spec.slot.on))
                    : PostKey.week(releases[spec.slot.release].id(), spec.slot.offset, spec.slot.n);
        const created = spec.createdAt === undefined ? Instant.ofEpochMs(1_800_000_000_000 + index) : Instant.of(spec.createdAt);
        records[spec.name] = Post.restore({
            id: fixedId(8, index) as Id<'Post'>,
            slot,
            episodeFrom: spec.from === undefined ? null : Day.of(spec.from),
            coversDay: spec.covers === undefined ? null : Day.of(spec.covers),
            day: Day.of(spec.day),
            blank: spec.blank ?? false,
            songId: spec.song === null ? null : songs[spec.song].id(),
            kind: spec.kind,
            title: spec.title ?? null,
            notes: spec.notes ?? null,
            status: spec.status,
            completedAt: spec.status === WorkStatus.Done || spec.status === WorkStatus.Skipped ? at(spec.day) : null,
            shotAt: null,
            cutAt: null,
            shootId: null,
            seriesId: spec.series === undefined ? (slot?.seriesId() ?? null) : spec.series === null ? null : seriesId(spec.series),
            createdAt: created,
            updatedAt: created,
        });
    });
    const extra = Array.from({ length: options.extraSongs ?? 0 }, (_, index) =>
        Song.create(newId<'Song'>(), `Extra ${String(index)}`, DefaultStageTemplate, Instant.ofEpochMs(1_700_100_000_000 + index)),
    );
    const stepOf = (release: ReleaseName, key: StepKey) => {
        const step = plans[release].step(key);
        if (step === null) {
            throw new Error(`No ${key} on ${release}`);
        }
        return step;
    };
    const SOURCES: Partial<Record<StepKey, ClipFacts['source']>> = {
        video_shoot: ClipSource.VideoShoot,
        post_release_shoot: ClipSource.PostReleaseShoot,
        photo_shoot: ClipSource.Photo,
    };
    const clips: ClipFacts[] = (options.clips ?? []).map((spec, index) => {
        const post = spec.post;
        return {
            linkId: fixedId(7, index) as Id<'FileLink'>,
            songId: spec.song === null ? null : songs[spec.song].id(),
            kind: spec.kind,
            source: spec.step === null ? ClipSource.Studio : (SOURCES[spec.step.key] ?? ClipSource.Other),
            releaseId: spec.step === null ? null : releases[spec.step.release].id(),
            stepId: spec.step === null ? null : stepOf(spec.step.release, spec.step.key).id(),
            shootId: null,
            readyOn: Day.of(spec.ready),
            postKey:
                post === undefined
                    ? null
                    : 'step' in post
                      ? PostKey.step(stepOf(post.step.release, post.step.key).id())
                      : 'slot' in post
                        ? PostKey.parse(post.slot)
                        : (records[post.record]?.key() ?? null),
            usedOn: spec.used === undefined ? null : Day.of(spec.used),
        };
    });
    const today = Day.of(options.today ?? '2027-07-01');
    const input: PlanInput = {
        today,
        until: Day.of(options.until ?? '2027-09-26'),
        zone: ZONE,
        settings: options.settings ?? PublishingSettings.defaults(),
        releases: Object.values(releases),
        plans: new Map(Object.values(plans).map((plan) => [plan.releaseId(), plan])),
        songs: [...Object.values(songs), ...extra],
        promotions,
        records: Object.values(records),
        matched: new Set(),
        clips,
        series: Object.values(series),
        rhythmSeriesId: options.rhythmSeries === undefined ? null : seriesId(options.rhythmSeries),
    };
    const names = new Map<string, string>();
    for (const name of SONG_NAMES) {
        names.set(songs[name].id(), name);
    }
    for (const [name, release] of Object.entries(releases)) {
        names.set(release.id(), name);
    }
    for (const [name, plan] of Object.entries(plans)) {
        for (const step of plan.steps()) {
            names.set(step.id(), `${name}-${step.key() ?? ''}`);
        }
    }
    for (const [name, record] of Object.entries(records)) {
        names.set(record.id(), name);
    }
    (options.clips ?? []).forEach((spec, index) => {
        names.set(fixedId(7, index), spec.name);
    });
    for (const [seriesName, one] of Object.entries(series)) {
        names.set(one.id(), seriesName);
    }
    const name = (key: string): string => key.replace(/[0-9A-HJKMNP-TV-Z]{26}/g, (id) => names.get(id) ?? id);
    return {
        input,
        songs,
        releases,
        plans,
        records,
        clips,
        series,
        name,
        songName: (id) => (id === null ? '' : (names.get(id) ?? id)),
    };
}

export const newPostId = (): Id<'Post'> => newId<'Post'>();

export interface FilledPlan {
    readonly world: World;
    readonly rows: readonly Post[];
    readonly plan: PublishingPlan;
}

export function fillRows(input: PlanInput, now: Instant = Instant.of('2027-07-01T08:00:00Z')): Post[] {
    let n = 0;
    const filled = PlanFill.run({ ...input, now, newId: () => fixedId(6, n++) as Id<'Post'> });
    const gone = new Set<string>(filled.remove);
    const saved = new Map(filled.save.map((post) => [post.id(), post]));
    return [...input.records.filter((post) => !gone.has(post.id())).map((post) => saved.get(post.id()) ?? post), ...filled.create];
}

export function filledPlan(options: WorldOptions = {}): FilledPlan {
    const world = buildWorld(options);
    const rows = fillRows(world.input);
    return { world, rows, plan: PlanReader.read({ ...world.input, records: rows }) };
}
