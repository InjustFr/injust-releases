import type { ReleaseRepository } from '../../Catalog/Domain/ReleaseRepository';
import type { FileLink } from '../Domain/FileLink';
import { LinkTargetType } from '../Domain/LinkTarget';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { SongRepository } from '../../Studio/Domain/SongRepository';
import type { ReleaseLinks } from '../../Catalog/Application/ReleaseLinks';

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
