import type { FootageView } from '../../../../contract/views';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { ClipLinks } from '../ClipLinks';
import type { ShowFootageHandler } from '../ShowFootage/ShowFootageHandler';
import type { TagClip } from './TagClip';

export class TagClipHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowFootageHandler,
    ) {}

    handle(command: TagClip): Promise<FootageView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            ClipLinks.video(index, command.linkId);
            if (command.songId !== null) {
                index.song(command.songId);
            }
            const clip = this.clips.of(command.linkId, now);
            clip.tag(command.songId, command.kind, now);
            this.clips.save(clip);
        });
        return this.show.handle();
    }
}
