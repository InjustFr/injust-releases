import type { Release } from '../../Domain/Catalog/Release';
import type { Contributor } from '../../Domain/Credits/Contributor';
import { SongCredits } from '../../Domain/Credits/SongCredits';
import type { FileLink } from '../../Domain/Library/FileLink';
import type { LibraryRoot } from '../../Domain/Library/LibraryRoot';
import { LinkTargetType, type LinkTarget } from '../../Domain/Library/LinkTarget';
import { ReleaseOrder } from '../../Domain/Catalog/ReleaseOrder';
import { NeededBy, type NeededByDay, type NeededByDays } from '../../Domain/Planning/NeededBy';
import { Plan } from '../../Domain/Planning/Plan';
import type { ArtistIdentity } from '../../Domain/Preferences/ArtistIdentity';
import type { PublishingSettings } from '../../Domain/Preferences/PublishingSettings';
import type { Clip } from '../../Domain/Publishing/Clip';
import { ClipSources, type ClipFacts, type ClipStep } from '../../Domain/Publishing/ClipSources';
import type { PlanInput } from '../../Domain/Publishing/PlanFacts';
import type { Post } from '../../Domain/Publishing/Post';
import type { Series } from '../../Domain/Publishing/Series';
import type { Shoot } from '../../Domain/Publishing/Shoot';
import type { PublishingPlan } from '../../Domain/Publishing/PublishingPlan';
import { HORIZON_DAYS } from '../../Domain/Publishing/PublishingConstants';
import { PlanReader } from '../../Domain/Publishing/PlanReader';
import type { SongPromotion } from '../../Domain/Publishing/SongPromotion';
import type { Day } from '../../Domain/Shared/Day';
import { NotFound, NotFoundSubject } from '../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../Domain/Shared/Id';
import type { Song } from '../../Domain/Studio/Song';
import type { CatalogSnapshot } from '../CatalogSnapshot';

const push = <T>(map: Map<string, T[]>, key: string, value: T): void => {
    const list = map.get(key);
    if (list === undefined) {
        map.set(key, [value]);
    } else {
        list.push(value);
    }
};

const targetKey = (target: LinkTarget): string => `${target.type}:${target.id}`;

export class CatalogIndex {
    private readonly ordered: readonly Release[];
    private readonly releasesById: ReadonlyMap<string, Release>;
    private readonly songsById: ReadonlyMap<string, Song>;
    private readonly plansByRelease: ReadonlyMap<string, Plan>;
    private readonly children = new Map<string, Release[]>();
    private readonly bySong = new Map<string, Release[]>();
    private readonly songList: readonly Song[];
    private readonly linksByTarget = new Map<string, FileLink[]>();
    private readonly linksById: ReadonlyMap<string, FileLink>;
    private readonly rootsById: ReadonlyMap<string, LibraryRoot>;
    private readonly rootList: readonly LibraryRoot[];
    private neededByCache: { today: Day; days: NeededByDays } | null = null;
    private publishingCache: { today: Day; plan: PublishingPlan } | null = null;
    private readonly records: readonly Post[];
    private readonly matched: ReadonlySet<string>;
    private readonly promotions: ReadonlyMap<string, SongPromotion>;
    private readonly clipsByLink: ReadonlyMap<string, Clip>;
    private clipFactsCache: readonly ClipFacts[] | null = null;
    readonly publishingSettings: PublishingSettings;
    readonly zone: string;
    readonly artist: ArtistIdentity;
    private readonly contributorList: readonly Contributor[];
    private readonly contributorsById: ReadonlyMap<string, Contributor>;
    private readonly creditsBySong: ReadonlyMap<string, SongCredits>;
    private readonly shootList: readonly Shoot[];
    private readonly seriesList: readonly Series[];
    private readonly seriesById: ReadonlyMap<string, Series>;
    readonly rhythmSeriesId: Id<'Series'> | null;

    constructor(snapshot: CatalogSnapshot) {
        this.ordered = [...snapshot.releases].sort(ReleaseOrder.byDate);
        this.releasesById = new Map(this.ordered.map((release) => [release.id(), release]));
        this.songList = snapshot.songs;
        this.songsById = new Map(snapshot.songs.map((song) => [song.id(), song]));
        this.plansByRelease = new Map(snapshot.plans.map((plan) => [plan.releaseId(), plan]));
        this.records = snapshot.posts;
        this.matched = snapshot.matched;
        this.shootList = snapshot.shoots;
        this.seriesList = snapshot.series;
        this.seriesById = new Map(snapshot.series.map((series) => [series.id(), series]));
        this.rhythmSeriesId = snapshot.rhythmSeriesId;
        this.promotions = new Map(snapshot.promotions.map((promotion) => [promotion.songId(), promotion]));
        this.clipsByLink = new Map(snapshot.clips.map((clip) => [clip.linkId(), clip]));
        this.publishingSettings = snapshot.publishing;
        this.zone = snapshot.zone;
        this.artist = snapshot.artist;
        this.contributorList = snapshot.contributors;
        this.contributorsById = new Map(snapshot.contributors.map((contributor) => [contributor.id(), contributor]));
        this.creditsBySong = new Map(snapshot.credits.map((credits) => [credits.songId(), credits]));
        this.linksById = new Map(snapshot.links.map((link) => [link.id(), link]));
        this.rootList = snapshot.roots;
        this.rootsById = new Map(snapshot.roots.map((root) => [root.id(), root]));
        for (const link of snapshot.links) {
            push(this.linksByTarget, targetKey(link.target()), link);
        }
        for (const release of this.ordered) {
            const parentId = release.parentId();
            if (parentId !== null) {
                push(this.children, parentId, release);
            }
            for (const songId of release.songIds()) {
                push(this.bySong, songId, release);
            }
        }
    }

    releases(): readonly Release[] {
        return this.ordered;
    }

    release(id: Id<'Release'>): Release {
        const release = this.releasesById.get(id);
        if (release === undefined) {
            throw new NotFound(NotFoundSubject.Release, id);
        }
        return release;
    }

    songs(): readonly Song[] {
        return this.songList;
    }

    song(id: Id<'Song'>): Song {
        const song = this.songsById.get(id);
        if (song === undefined) {
            throw new NotFound(NotFoundSubject.Song, id);
        }
        return song;
    }

    neededBy(songId: Id<'Song'>, today: Day): readonly NeededByDay[] {
        let cache = this.neededByCache;
        if (cache?.today.equals(today) !== true) {
            const releases = this.ordered.map((release) => ({ release, plan: this.planOf(release) }));
            cache = { today, days: NeededBy.compute(releases, today) };
            this.neededByCache = cache;
        }
        return cache.days.get(songId) ?? [];
    }

    findSong(id: Id<'Song'>): Song | null {
        return this.songsById.get(id) ?? null;
    }

    publishing(today: Day): PublishingPlan {
        let cache = this.publishingCache;
        if (cache?.today.equals(today) !== true) {
            cache = {
                today,
                plan: PlanReader.read(this.planInput(today)),
            };
            this.publishingCache = cache;
        }
        return cache.plan;
    }

    planInput(today: Day): PlanInput {
        return {
            today,
            until: today.plus(HORIZON_DAYS),
            zone: this.zone,
            settings: this.publishingSettings,
            releases: this.ordered,
            plans: this.plansByRelease,
            songs: this.songList,
            promotions: this.promotions,
            records: this.records,
            matched: this.matched,
            clips: this.clipFacts(),
            series: this.seriesList,
            rhythmSeriesId: this.rhythmSeriesId,
        };
    }

    contributors(): readonly Contributor[] {
        return this.contributorList;
    }

    people(): ReadonlyMap<string, Contributor> {
        return this.contributorsById;
    }

    creditsOf(songId: Id<'Song'>): SongCredits {
        return this.creditsBySong.get(songId) ?? SongCredits.empty(songId);
    }

    allCredits(): SongCredits[] {
        return [...this.creditsBySong.values()];
    }

    clipFacts(): readonly ClipFacts[] {
        if (this.clipFactsCache === null) {
            const steps = new Map<string, ClipStep>();
            for (const release of this.ordered) {
                for (const step of this.planOf(release).steps()) {
                    steps.set(step.id(), { release, step });
                }
            }
            this.clipFactsCache = ClipSources.facts({
                links: [...this.linksById.values()],
                clips: this.clipsByLink,
                steps,
                stages: new Set(this.songList.flatMap((song) => song.stages().map((stage) => stage.id()))),
                shoots: new Map(this.shootList.map((shoot) => [shoot.id(), shoot.day()])),
                zone: this.zone,
            });
        }
        return this.clipFactsCache;
    }

    clip(linkId: Id<'FileLink'>): Clip | null {
        return this.clipsByLink.get(linkId) ?? null;
    }

    promotionOf(songId: Id<'Song'>): SongPromotion | null {
        return this.promotions.get(songId) ?? null;
    }

    posts(): readonly Post[] {
        return this.records;
    }

    series(): readonly Series[] {
        return this.seriesList;
    }

    findSeries(id: Id<'Series'>): Series | null {
        return this.seriesById.get(id) ?? null;
    }

    oneSeries(id: Id<'Series'>): Series {
        const series = this.seriesById.get(id);
        if (series === undefined) {
            throw new NotFound(NotFoundSubject.Series, id);
        }
        return series;
    }

    shootSize(seriesId: Id<'Series'> | null): number {
        const series = seriesId === null ? null : this.findSeries(seriesId);
        return series?.videosPerShoot() ?? this.publishingSettings.shootBatch;
    }

    shoots(): readonly Shoot[] {
        return this.shootList;
    }

    shoot(id: Id<'Shoot'>): Shoot {
        const shoot = this.shootList.find((candidate) => candidate.id() === id);
        if (shoot === undefined) {
            throw new NotFound(NotFoundSubject.Shoot, id);
        }
        return shoot;
    }

    parentOf(release: Release): Release | null {
        const parentId = release.parentId();
        return parentId === null ? null : (this.releasesById.get(parentId) ?? null);
    }

    childrenOf(release: Release): readonly Release[] {
        return this.children.get(release.id()) ?? [];
    }

    singleCarrying(release: Release, songId: Id<'Song'>): Release | null {
        return this.childrenOf(release).find((single) => single.hasSong(songId)) ?? null;
    }

    others(release: Release): Release[] {
        return this.ordered.filter((other) => other.id() !== release.id());
    }

    songsOf(release: Release): Song[] {
        return release.songIds().flatMap((songId) => {
            const song = this.songsById.get(songId);
            return song === undefined ? [] : [song];
        });
    }

    planOf(release: Release): Plan {
        return this.plansByRelease.get(release.id()) ?? Plan.empty(release.id());
    }

    releasesOf(songId: Id<'Song'>): readonly Release[] {
        return this.bySong.get(songId) ?? [];
    }

    roots(): readonly LibraryRoot[] {
        return this.rootList;
    }

    rootMap(): ReadonlyMap<string, LibraryRoot> {
        return this.rootsById;
    }

    link(id: Id<'FileLink'>): FileLink | null {
        return this.linksById.get(id) ?? null;
    }

    linksAmong(ids: readonly Id<'FileLink'>[]): FileLink[] {
        return ids.flatMap((id) => {
            const link = this.linksById.get(id);
            return link === undefined ? [] : [link];
        });
    }

    linksOf(target: LinkTarget): readonly FileLink[] {
        return this.linksByTarget.get(targetKey(target)) ?? [];
    }

    songLinks(song: Song): FileLink[] {
        return [
            ...this.linksOf({ type: LinkTargetType.Song, id: song.id() }),
            ...song.stages().flatMap((stage) => this.linksOf({ type: LinkTargetType.Stage, id: stage.id() })),
        ];
    }

    releaseLinks(release: Release): FileLink[] {
        return [
            ...this.linksOf({ type: LinkTargetType.Release, id: release.id() }),
            ...this.planOf(release)
                .steps()
                .flatMap((step) => this.linksOf({ type: LinkTargetType.PlanStep, id: step.id() })),
        ];
    }

    linksToProbe(releases: readonly Release[]): Id<'FileLink'>[] {
        const links = new Set<Id<'FileLink'>>();
        for (const release of releases) {
            const cover = release.coverLinkId();
            if (cover !== null) {
                links.add(cover);
            }
            for (const song of this.songsOf(release)) {
                const master = song.finalMasterLinkId();
                if (master !== null) {
                    links.add(master);
                }
            }
        }
        return [...links];
    }
}
