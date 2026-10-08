import { DomainException } from '../../Shared/Exception/DomainException';

export class ExportFromNewerVersion extends DomainException {
    constructor(version: number) {
        super('data.newer_export', { version });
    }
}
