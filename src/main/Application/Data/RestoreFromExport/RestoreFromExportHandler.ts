import { ExportDocument, type ExportShape } from '../../../Domain/Data/ExportDocument';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { Clock } from '../../Clock';
import type { ExportReader } from '../ExportReader';
import type { PendingRestore } from '../PendingRestore';

export class RestoreFromExportHandler {
    constructor(
        private readonly reader: ExportReader,
        private readonly pending: PendingRestore,
        private readonly clock: Clock,
        private readonly shape: ExportShape,
    ) {}

    handle(path: string): ExportDocument {
        const document = ExportDocument.of(this.reader.read(path), this.shape, LibraryPath.baseName(path));
        this.pending.request(path, this.clock.now());
        return document;
    }
}
