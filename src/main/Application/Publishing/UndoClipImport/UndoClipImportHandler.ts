import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import type { ShootRepository } from '../../../Domain/Publishing/ShootRepository';
import { NotFound } from '../../../Domain/Shared/Exception/NotFound';
import type { FileProbe } from '../../Library/FileProbe';
import type { Transaction } from '../../Transaction';
import type { UndoClipImport } from './UndoClipImport';

export class UndoClipImportHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly shoots: ShootRepository,
    ) {}

    handle(command: UndoClipImport): null {
        this.transaction.run(() => {
            for (const id of command.linkIds) {
                try {
                    this.links.remove(this.links.get(id));
                } catch (error) {
                    if (!(error instanceof NotFound)) {
                        throw error;
                    }
                }
            }
            this.shoots.removeUnused();
        });
        this.probe.clear();
        return null;
    }
}
