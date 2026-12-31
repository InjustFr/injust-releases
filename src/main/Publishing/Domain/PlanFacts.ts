import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseOrder } from '../../Catalog/Domain/ReleaseOrder';
import { Plan } from '../../Planning/Domain/Plan';
import type { PublishingSettings } from '../../Preferences/Domain/PublishingSettings';
import { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Song } from '../../Studio/Domain/Song';
import { Campaigns } from './Campaigns';
import type { ClipFacts } from './ClipSources';
import { Footage } from './Footage';
import type { Post } from './Post';
import type { PromotionPhase } from './PromotionPhase';
import { PromotionPhases } from './PromotionPhases';
import { PromotionTimeline } from './PromotionTimeline';
import type { PublishingPlanFacts } from './PublishingPlan';
import { ReleaseWeek, type WeekPost } from './ReleaseWeek';
import { Rotation } from './Rotation';
import type { Series } from './Series';
import type { SongPromotion } from './SongPromotion';
import { StepPosts, type StepPost } from './StepPosts';

export interface PlanInput {
    readonly today: Day;
    readonly until: Day;
    readonly zone: string;
    readonly settings: PublishingSettings;
    readonly releases: readonly Release[];
    readonly plans: ReadonlyMap<string, Plan>;
    readonly songs: readonly Song[];
    readonly promotions: ReadonlyMap<string, SongPromotion>;
    readonly records: readonly Post[];
    readonly matched: ReadonlySet<string>;
    readonly clips: readonly ClipFacts[];
    readonly series: readonly Series[];
    readonly rhythmSeriesId: Id<'Series'> | null;
}

export interface PlanWorld {
    readonly facts: PublishingPlanFacts;
    readonly weekPosts: readonly WeekPost[];
    readonly stepPosts: readonly StepPost[];
    isActive(songId: Id<'Song'>, day: Day): boolean;
    rotation(): Rotation;
}

export const PlanFacts = {
    of(input: PlanInput): PlanWorld {
        const { settings, zone } = input;
        const releases = [...input.releases].sort(ReleaseOrder.byDate);
        const planOf = (release: Release): Plan => input.plans.get(release.id()) ?? Plan.empty(release.id());
        const songReleases = new Map<string, Release[]>();
        for (const release of releases) {
            for (const songId of release.songIds()) {
                songReleases.set(songId, [...(songReleases.get(songId) ?? []), release]);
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
        const weekReleases = releases.filter((release) => ReleaseWeek.hasWeek(release, planOf(release), settings));
        const facts: PublishingPlanFacts = {
            footage: new Footage((songId) => releasesOf(songId).map((release) => ({ release, plan: planOf(release) })), input.today, zone),
            timelines,
            releasesOf,
            phaseOf,
            focusOf,
            weekReleases,
        };
        return {
            facts,
            weekPosts: ReleaseWeek.kept(
                weekReleases.flatMap((release) => ReleaseWeek.postsOf(release, newSongs.get(release.id()) ?? [], settings)),
            ),
            stepPosts: releases.flatMap((release) => StepPosts.postsOf(release, planOf(release), zone)).sort(StepPosts.compare),
            isActive,
            rotation: () =>
                new Rotation(input.songs, {
                    isActive,
                    activeSince: (songId, day) => timelines.get(songId)?.activeSince(day) ?? null,
                    phaseOf,
                    newest: (songId) =>
                        releasesOf(songId).reduce<Day | null>((max, release) => {
                            const releaseOn = release.releaseOn();
                            return releaseOn !== null && (max === null || releaseOn.isAfter(max)) ? releaseOn : max;
                        }, null),
                }),
        };
    },
};
