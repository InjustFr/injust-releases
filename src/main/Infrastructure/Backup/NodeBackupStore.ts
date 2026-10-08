import { accessSync, closeSync, constants, fsyncSync, openSync, readdirSync, renameSync, statSync, unlinkSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import type { BackupStore } from '../../Application/Data/BackupStore';
import { BackupFiles, PART_SUFFIX } from '../../Domain/Data/BackupFiles';

export class NodeBackupStore implements BackupStore {
    writable(folder: string): boolean {
        try {
            accessSync(folder, constants.W_OK);
            return statSync(folder).isDirectory();
        } catch {
            return false;
        }
    }

    write(folder: string, name: string, json: string): string {
        if (!BackupFiles.isBackup(name)) {
            throw new RangeError(`Not a backup file name: ${name}`);
        }
        return this.writeFile(join(folder, name), json);
    }

    writeFile(path: string, json: string): string {
        const part = `${path}${PART_SUFFIX}`;
        const descriptor = openSync(part, 'w');
        try {
            writeSync(descriptor, json);
            fsyncSync(descriptor);
        } finally {
            closeSync(descriptor);
        }
        renameSync(part, path);
        return path;
    }

    prune(folder: string, kept: number): number {
        const doomed = BackupFiles.toPrune(readdirSync(folder), kept);
        for (const name of doomed) {
            unlinkSync(join(folder, name));
        }
        return doomed.length;
    }
}
