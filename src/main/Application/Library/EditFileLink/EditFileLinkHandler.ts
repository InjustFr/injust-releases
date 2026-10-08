import type { FileLinkView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { FileKind } from '../../../Domain/Library/FileKind';
import type { FileLink } from '../../../Domain/Library/FileLink';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import type { Id } from '../../../Domain/Shared/Id';
import type { Instant } from '../../../Domain/Shared/Instant';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import type { EditFileLink } from './EditFileLink';

const COVER_KINDS: readonly FileKind[] = [FileKind.Artwork, FileKind.Visual];

export class EditFileLinkHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly presenter: FileLinkPresenter,
    ) {}

    handle(command: EditFileLink): Promise<FileLinkView> {
        const now = this.today.now();
        const link = this.transaction.run(() => {
            const edited = this.links.get(command.linkId);
            edited.relabel(command.label);
            edited.reclassify(command.kind);
            edited.numbered(command.version);
            this.links.save(edited);
            this.releaseChoices(edited, now);
            return edited;
        });
        return this.presenter.view(link);
    }

    private releaseChoices(link: FileLink, now: Instant): void {
        const target = link.target();
        if (target.type === LinkTargetType.Song && link.kind() !== FileKind.Master) {
            const song = this.songs.get(target.id as Id<'Song'>);
            if (song.finalMasterLinkId() === link.id()) {
                song.chooseFinalMaster(null, now);
                this.songs.save(song);
            }
        }
        if (target.type === LinkTargetType.Release && !COVER_KINDS.includes(link.kind())) {
            const release = this.releases.get(target.id as Id<'Release'>);
            if (release.coverLinkId() === link.id()) {
                release.chooseCover(null, now);
                this.releases.save(release);
            }
        }
    }
}
