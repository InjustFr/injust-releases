import type { FootageView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { ClipLinks } from '../ClipLinks';
import { FootageViews } from '../FootageViews';
import type { ShowFootageHandler } from '../ShowFootage/ShowFootageHandler';
import type { MarkClipsUsed } from './MarkClipsUsed';

export class MarkClipsUsedHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowFootageHandler,
    ) {}

    handle(command: MarkClipsUsed): Promise<FootageView> {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const footage = new FootageViews(index, index.publishing(today), today);
            for (const use of command.clips) {
                const { facts } = ClipLinks.video(index, use.linkId);
                const clip = this.clips.of(use.linkId, now);
                clip.markUsed(use.on, footage.reading(facts).post?.day ?? null, today, now);
                this.clips.save(clip);
            }
        });
        return this.show.handle();
    }
}
