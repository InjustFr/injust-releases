import type { FootageView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { ClipLinks } from '../ClipLinks';
import type { ShowFootageHandler } from '../ShowFootage/ShowFootageHandler';
import type { UnpickClip } from './UnpickClip';

export class UnpickClipHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowFootageHandler,
    ) {}

    handle(command: UnpickClip): Promise<FootageView> {
        const now = this.today.now();
        this.transaction.run(() => {
            ClipLinks.video(new CatalogIndex(this.reader.snapshot()), command.linkId);
            const clip = this.clips.of(command.linkId, now);
            clip.unpick(now);
            this.clips.save(clip);
        });
        return this.show.handle();
    }
}
