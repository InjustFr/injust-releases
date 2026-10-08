import type { Release } from '../../Domain/Catalog/Release';
import type { ReleaseRepository } from '../../Domain/Catalog/ReleaseRepository';
import { SingleFamily } from '../../Domain/Catalog/SingleFamily';
import type { Instant } from '../../Domain/Shared/Instant';
import type { SongRepository } from '../../Domain/Studio/SongRepository';

export class SingleFamilies {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
    ) {}

    attach(single: Release, parent: Release, now: Instant): void {
        single.attachTo(parent, now);
        this.ensureValid(single, parent);
    }

    ensureValid(single: Release, parent: Release): void {
        SingleFamily.ensureValid(single, parent, this.releases.childrenOf(parent.id()), (songId) => this.songs.get(songId).title());
    }

    editTracklist(release: Release, edit: () => void): void {
        const parentId = release.parentId();
        const lead = release.firstSongId();
        edit();
        if (parentId === null) {
            return;
        }
        const parent = this.releases.get(parentId);
        SingleFamily.ensureLeadKept(release, lead, parent);
        this.ensureValid(release, parent);
    }
}
