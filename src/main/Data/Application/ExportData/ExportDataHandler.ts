import type { ExportReportView } from '../../../../contract/views';
import { BackupFiles } from '../../Domain/BackupFiles';
import type { Today } from '../../../Shared/Application/Today';
import type { BackupStore } from '../BackupStore';
import type { DataDump } from '../DataDump';

export class ExportDataHandler {
    constructor(
        private readonly store: BackupStore,
        private readonly dump: DataDump,
        private readonly today: Today,
        private readonly appVersion: string,
    ) {}

    defaultName(): string {
        return BackupFiles.exportName(this.today.date());
    }

    handle(path: string): ExportReportView {
        const dump = this.dump.export(this.appVersion, this.today.now());
        const file = this.store.writeFile(BackupFiles.withJsonExtension(path), dump.json);
        return { canceled: false, file, rows: dump.rows };
    }
}
