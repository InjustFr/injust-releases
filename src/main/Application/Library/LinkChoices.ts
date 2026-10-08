import type { ReleaseRepository } from '../../Domain/Catalog/ReleaseRepository';
import type { FileLink } from '../../Domain/Library/FileLink';
import { LinkTargetType } from '../../Domain/Library/LinkTarget';
import type { Id } from '../../Domain/Shared/Id';
import type { Instant } from '../../Domain/Shared/Instant';
import type { SongRepository } from '../../Domain/Studio/SongRepository';
import type { ReleaseLinks } from '../Catalog/ReleaseLinks';

export class LinkChoices {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
        private readonly releaseLinks: ReleaseLinks,
    ) {}

    recheck(link: FileLink, now: Instant): void {
        const target = link.target();
        if (target.type === LinkTargetType.Song) {
            const song = this.songs.get(target.id as Id<'Song'>);
            if (song.recheckFinalMaster(link, now)) {
                this.songs.save(song);
            }
        }
        if (target.type === LinkTargetType.Release) {
            const release = this.releases.get(target.id as Id<'Release'>);
            if (release.recheckCover(this.releaseLinks.get(link.id()), now)) {
                this.releases.save(release);
            }
        }
    }
}
