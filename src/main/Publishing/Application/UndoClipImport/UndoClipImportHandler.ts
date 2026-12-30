import type { FileLinkRepository } from '../../../Library/Domain/FileLinkRepository';
import type { ShootRepository } from '../../Domain/ShootRepository';
import { NotFound } from '../../../Shared/Domain/Exception/NotFound';
import type { FileProbe } from '../../../Library/Application/FileProbe';
import type { Transaction } from '../../../Shared/Application/Transaction';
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
