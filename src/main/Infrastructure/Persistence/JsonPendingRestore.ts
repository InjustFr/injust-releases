import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PendingRestore } from '../../Application/Data/PendingRestore';
import type { Instant } from '../../Domain/Shared/Instant';

export const RESTORE_POINTER = 'restore-pending.json';

export class JsonPendingRestore implements PendingRestore {
    constructor(private readonly userDataDir: string) {}

    get path(): string {
        return join(this.userDataDir, RESTORE_POINTER);
    }

    request(path: string, now: Instant): void {
        writeFileSync(this.path, `${JSON.stringify({ path, requestedAt: now.toString() }, null, 2)}\n`);
    }

    read(): string | null {
        if (!existsSync(this.path)) {
            return null;
        }
        try {
            const pointer = JSON.parse(readFileSync(this.path, 'utf8')) as unknown;
            if (typeof pointer === 'object' && pointer !== null && 'path' in pointer && typeof pointer.path === 'string') {
                return pointer.path;
            }
        } catch {
            return '';
        }
        return '';
    }

    clear(): void {
        if (existsSync(this.path)) {
            unlinkSync(this.path);
        }
    }
}
