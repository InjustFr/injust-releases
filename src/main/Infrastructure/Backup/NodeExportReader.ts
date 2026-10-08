import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import type { ExportReader } from '../../Application/Data/ExportReader';
import { NotAnExport } from '../../Domain/Data/Exception/NotAnExport';

export const EXPORT_MAX_BYTES = 200 * 1024 * 1024;

export class NodeExportReader implements ExportReader {
    read(path: string): unknown {
        try {
            const facts = statSync(path);
            if (!facts.isFile() || facts.size > EXPORT_MAX_BYTES) {
                throw new NotAnExport(basename(path));
            }
            return JSON.parse(readFileSync(path, 'utf8')) as unknown;
        } catch (error) {
            if (error instanceof NotAnExport) {
                throw error;
            }
            throw new NotAnExport(basename(path));
        }
    }
}
