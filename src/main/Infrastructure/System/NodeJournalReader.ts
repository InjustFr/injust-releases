import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SP_JOURNAL_FILE } from '../../../contract/taskFeed';
import type { JournalRead, JournalReader } from '../../Application/Tasks/JournalReader';

export const JOURNAL_MAX_BYTES = 4 * 1024 * 1024;

export class NodeJournalReader implements JournalReader {
    private last: string | null = null;

    constructor(private readonly folder: string) {}

    path(): string {
        return join(this.folder, SP_JOURNAL_FILE);
    }

    read(): JournalRead {
        let stamp: string;
        try {
            const stats = statSync(this.path());
            if (!stats.isFile() || stats.size > JOURNAL_MAX_BYTES) {
                this.last = null;
                return { type: 'missing' };
            }
            stamp = `${String(stats.size)}:${String(stats.mtimeMs)}`;
        } catch {
            this.last = null;
            return { type: 'missing' };
        }
        if (stamp === this.last) {
            return { type: 'unchanged' };
        }
        try {
            const text = readFileSync(this.path(), 'utf8');
            this.last = stamp;
            return { type: 'read', text };
        } catch {
            this.last = null;
            return { type: 'missing' };
        }
    }
}
