import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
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

    read(): Promise<JournalRead> {
        return Promise.resolve(this.readNow());
    }

    private readNow(): JournalRead {
        let fd: number;
        try {
            fd = openSync(this.path(), constants.O_RDONLY | constants.O_NOFOLLOW);
        } catch {
            return this.missing();
        }
        try {
            const stats = fstatSync(fd);
            if (!stats.isFile() || stats.size > JOURNAL_MAX_BYTES) {
                return this.missing();
            }
            const stamp = `${String(stats.size)}:${String(stats.mtimeMs)}`;
            if (stamp === this.last) {
                return { type: 'unchanged' };
            }
            const text = this.bounded(fd);
            if (text === null) {
                return this.missing();
            }
            this.last = stamp;
            return { type: 'read', text };
        } catch {
            return this.missing();
        } finally {
            closeSync(fd);
        }
    }

    private bounded(fd: number): string | null {
        const buffer = Buffer.alloc(JOURNAL_MAX_BYTES + 1);
        let length = 0;
        for (;;) {
            const count = readSync(fd, buffer, length, buffer.length - length, null);
            if (count === 0) {
                return buffer.subarray(0, length).toString('utf8');
            }
            length += count;
            if (length > JOURNAL_MAX_BYTES) {
                return null;
            }
        }
    }

    private missing(): JournalRead {
        this.last = null;
        return { type: 'missing' };
    }
}
