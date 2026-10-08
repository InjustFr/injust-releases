import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { NotFound } from '../../../Domain/Shared/Exception/NotFound';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { SongRemoval } from '../../Studio/SongRemoval';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { FileProbe } from '../FileProbe';
import type { UndoSongFolderImport } from './UndoSongFolderImport';

const unlessGone = <T>(read: () => T): T | null => {
    try {
        return read();
    } catch (error) {
        if (error instanceof NotFound) {
            return null;
        }
        throw error;
    }
};

export class UndoSongFolderImportHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly removal: SongRemoval,
        private readonly links: FileLinkRepository,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: UndoSongFolderImport): null {
        const now = this.today.now();
        this.transaction.run(() => {
            for (const id of command.linkIds) {
                const link = unlessGone(() => this.links.get(id));
                if (link !== null) {
                    this.links.remove(link);
                }
            }
            for (const id of command.songIds) {
                const song = unlessGone(() => this.songs.get(id));
                if (song !== null) {
                    this.removal.remove(song, now);
                }
            }
        });
        this.probe.clear();
        return null;
    }
}
