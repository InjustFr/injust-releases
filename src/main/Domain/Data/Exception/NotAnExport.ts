import { InvalidExport } from './InvalidExport';

export class NotAnExport extends InvalidExport {
    constructor(name: string) {
        super('data.not_an_export', { name });
    }
}
