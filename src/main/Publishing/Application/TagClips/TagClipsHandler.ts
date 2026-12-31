import type { FootageView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { ClipLinks } from '../ClipLinks';
import type { ShowFootageHandler } from '../ShowFootage/ShowFootageHandler';
import type { TagClips } from './TagClips';

export class TagClipsHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowFootageHandler,
    ) {}

    handle(command: TagClips): Promise<FootageView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            for (const tags of command.clips) {
                ClipLinks.video(index, tags.linkId);
                if (tags.songId !== null) {
                    index.song(tags.songId);
                }
                const clip = this.clips.of(tags.linkId, now);
                clip.tag(tags.songId, tags.kind, now);
                this.clips.save(clip);
            }
        });
        return this.show.handle();
    }
}
