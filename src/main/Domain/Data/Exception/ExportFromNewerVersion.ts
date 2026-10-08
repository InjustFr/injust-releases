import { InvalidExport } from './InvalidExport';

export class ExportFromNewerVersion extends InvalidExport {
    constructor(version: number) {
        super('data.newer_export', { version });
    }
}
