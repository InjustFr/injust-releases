import type { FileLinkView } from '../../../../contract/views';
import { AlreadyLinked } from '../../../Domain/Library/Exception/AlreadyLinked';
import { NotOnItsSong } from '../../../Domain/Library/Exception/NotOnItsSong';
import type { FileLink } from '../../../Domain/Library/FileLink';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LinkTargetType, type LinkTarget } from '../../../Domain/Library/LinkTarget';
import type { Id } from '../../../Domain/Shared/Id';
import type { Song } from '../../../Domain/Studio/Song';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Transaction } from '../../Transaction';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import { LinkReader } from '../LinkReader';
import type { AttachFileLink } from './AttachFileLink';

export class AttachFileLinkHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly songs: SongRepository,
        private readonly roots: LibraryRootRepository,
        private readonly transaction: Transaction,
        private readonly presenter: FileLinkPresenter,
    ) {}

    handle(command: AttachFileLink): Promise<FileLinkView> {
        const link = this.transaction.run(() => {
            const moved = this.links.get(command.linkId);
            const target: LinkTarget = { type: command.target.type, id: command.target.id };
            if (!AttachFileLinkHandler.within(this.songOf(moved.target()), target)) {
                throw new NotOnItsSong();
            }
            if (moved.target().type === target.type && moved.target().id === target.id) {
                return moved;
            }
            if (this.links.ofTarget(target).some((other) => other.id() !== moved.id() && other.isAt(moved.location()))) {
                throw new AlreadyLinked(this.nameOf(moved));
            }
            moved.retarget(target);
            this.links.save(moved);
            return moved;
        });
        return this.presenter.view(link);
    }

    private songOf(target: LinkTarget): Song | null {
        if (target.type === LinkTargetType.Song) {
            return this.songs.get(target.id as Id<'Song'>);
        }
        return target.type === LinkTargetType.Stage ? this.songs.getByStage(target.id as Id<'Stage'>) : null;
    }

    private static within(song: Song | null, target: LinkTarget): boolean {
        if (song === null) {
            return false;
        }
        return target.type === LinkTargetType.Song ? target.id === song.id() : song.stages().some((stage) => stage.id() === target.id);
    }

    private nameOf(link: FileLink): string {
        return link.label() ?? LibraryPath.baseName(LinkReader.pathOf(link, LinkReader.rootsById(this.roots.all())));
    }
}
