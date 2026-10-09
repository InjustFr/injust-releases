import { FootageSource, isShootSource } from './FootageSource';
import { PostKind } from './PostKind';
import { PromotionPhase } from './PromotionPhase';

export interface PostKindEntry {
    readonly key: PostKind;
    readonly sources: readonly FootageSource[];
    readonly byHand: boolean;
    readonly seconds: readonly [number, number];
}

const { VideoShoot, PostReleaseShoot, Studio, Screen, Photo, Art, Day } = FootageSource;

const ROWS: readonly [PostKind, readonly FootageSource[], number, number, boolean][] = [
    [PostKind.CoverReveal, [Art], 7, 12, false],
    [PostKind.TeaserSnippet, [VideoShoot], 10, 15, false],
    [PostKind.PresavePush, [VideoShoot], 10, 20, false],
    [PostKind.Countdown, [VideoShoot], 7, 15, false],
    [PostKind.SongStory, [VideoShoot, PostReleaseShoot], 20, 45, false],
    [PostKind.StudioBts, [Studio], 10, 30, false],
    [PostKind.LayerBreakdown, [Screen], 20, 40, false],
    [PostKind.GuitarPlaythrough, [VideoShoot, PostReleaseShoot], 20, 45, false],
    [PostKind.BassPlaythrough, [VideoShoot, PostReleaseShoot], 20, 45, false],
    [PostKind.VocalTake, [VideoShoot, Studio], 10, 30, false],
    [PostKind.ToneClip, [Screen], 15, 30, false],
    [PostKind.GearSetup, [Photo], 7, 15, false],
    [PostKind.AudioSnippet, [Photo, Art], 15, 30, false],
    [PostKind.MoodBroll, [VideoShoot], 7, 15, false],
    [PostKind.LyricClip, [VideoShoot], 10, 20, false],
    [PostKind.OutNow, [VideoShoot], 10, 20, false],
    [PostKind.TracklistMontage, [VideoShoot], 20, 40, false],
    [PostKind.Performance, [VideoShoot, PostReleaseShoot], 20, 45, false],
    [PostKind.StrippedVersion, [PostReleaseShoot], 30, 60, false],
    [PostKind.HowToPlay, [PostReleaseShoot], 30, 60, false],
    [PostKind.Blooper, [Studio], 7, 20, false],
    [PostKind.ReactionStitch, [Day], 15, 45, true],
    [PostKind.Milestone, [Day], 7, 15, true],
];

const ENTRIES: readonly PostKindEntry[] = ROWS.map(([key, sources, from, to, byHand]) => ({ key, sources, byHand, seconds: [from, to] }));
const BY_KEY: ReadonlyMap<PostKind, PostKindEntry> = new Map(ENTRIES.map((entry) => [entry.key, entry]));
const SHOOT_ONLY: readonly PostKind[] = ENTRIES.filter((entry) => entry.sources.every(isShootSource)).map((entry) => entry.key);

const LISTS: Readonly<Record<PromotionPhase, readonly PostKind[]>> = {
    [PromotionPhase.Pre]: [
        PostKind.StudioBts,
        PostKind.SongStory,
        PostKind.MoodBroll,
        PostKind.VocalTake,
        PostKind.PresavePush,
        PostKind.GuitarPlaythrough,
        PostKind.AudioSnippet,
        PostKind.TeaserSnippet,
    ],
    [PromotionPhase.Fresh]: [
        PostKind.GuitarPlaythrough,
        PostKind.LyricClip,
        PostKind.LayerBreakdown,
        PostKind.VocalTake,
        PostKind.Performance,
        PostKind.BassPlaythrough,
        PostKind.StudioBts,
        PostKind.HowToPlay,
        PostKind.StrippedVersion,
        PostKind.Blooper,
    ],
    [PromotionPhase.Settling]: [
        PostKind.Performance,
        PostKind.HowToPlay,
        PostKind.StrippedVersion,
        PostKind.GuitarPlaythrough,
        PostKind.LyricClip,
        PostKind.ToneClip,
        PostKind.SongStory,
        PostKind.BassPlaythrough,
        PostKind.Blooper,
        PostKind.LayerBreakdown,
    ],
    [PromotionPhase.Catalogue]: [
        PostKind.AudioSnippet,
        PostKind.GearSetup,
        PostKind.ToneClip,
        PostKind.GuitarPlaythrough,
        PostKind.HowToPlay,
        PostKind.Performance,
        PostKind.Blooper,
        PostKind.MoodBroll,
        PostKind.LayerBreakdown,
    ],
};

function entryOf(key: PostKind): PostKindEntry {
    const entry = BY_KEY.get(key);
    if (entry === undefined) {
        throw new RangeError(`Unknown post kind: ${key}`);
    }
    return entry;
}

export const PostKinds = {
    entries(): readonly PostKindEntry[] {
        return ENTRIES;
    },

    entry(key: PostKind): PostKindEntry {
        return entryOf(key);
    },

    sources(key: PostKind): readonly FootageSource[] {
        return entryOf(key).sources;
    },

    isByHand(key: PostKind): boolean {
        return entryOf(key).byHand;
    },

    seconds(key: PostKind): readonly [number, number] {
        return entryOf(key).seconds;
    },

    shootOnly(): readonly PostKind[] {
        return SHOOT_ONLY;
    },

    isShootOnly(key: PostKind): boolean {
        return SHOOT_ONLY.includes(key);
    },

    listOf(phase: PromotionPhase): readonly PostKind[] {
        return LISTS[phase];
    },
};
