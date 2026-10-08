import type { Release } from '../../Domain/Catalog/Release';
import { ReleaseOrder } from '../../Domain/Catalog/ReleaseOrder';
import { NeededBy, type NeededByDay, type NeededByDays } from '../../Domain/Planning/NeededBy';
import { Plan } from '../../Domain/Planning/Plan';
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

export class CatalogIndex {
    private readonly ordered: readonly Release[];
    private readonly releasesById: ReadonlyMap<string, Release>;
    private readonly songsById: ReadonlyMap<string, Song>;
    private readonly plansByRelease: ReadonlyMap<string, Plan>;
    private readonly children = new Map<string, Release[]>();
    private readonly bySong = new Map<string, Release[]>();
    private readonly songList: readonly Song[];
    private neededByCache: { today: Day; days: NeededByDays } | null = null;

    constructor(snapshot: CatalogSnapshot) {
        this.ordered = [...snapshot.releases].sort(ReleaseOrder.byDate);
        this.releasesById = new Map(this.ordered.map((release) => [release.id(), release]));
        this.songList = snapshot.songs;
        this.songsById = new Map(snapshot.songs.map((song) => [song.id(), song]));
        this.plansByRelease = new Map(snapshot.plans.map((plan) => [plan.releaseId(), plan]));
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
