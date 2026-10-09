import { randomUUID } from 'node:crypto';
import {
    accessSync,
    closeSync,
    constants,
    fsyncSync,
    lstatSync,
    openSync,
    readdirSync,
    renameSync,
    rmSync,
    statSync,
    unlinkSync,
    writeSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { BackupStore } from '../../Application/Data/BackupStore';
import { BackupFiles } from '../../Domain/Data/BackupFiles';

const EXCLUSIVE = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW;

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

    writeFile(path: string, contents: string | Uint8Array): string {
        const part = join(dirname(path), BackupFiles.partName(basename(path), randomUUID()));
        const descriptor = openSync(part, EXCLUSIVE, 0o644);
        try {
            try {
                if (typeof contents === 'string') {
                    writeSync(descriptor, contents);
                } else {
                    writeSync(descriptor, contents);
                }
                fsyncSync(descriptor);
            } finally {
                closeSync(descriptor);
            }
            renameSync(part, path);
        } catch (error) {
            rmSync(part, { force: true });
            throw error;
        }
        return path;
    }

    prune(folder: string, kept: number): number {
        const names = readdirSync(folder);
        for (const name of names.filter((candidate) => BackupFiles.isBackupPart(candidate))) {
            const path = join(folder, name);
            if (lstatSync(path).isFile()) {
                unlinkSync(path);
            }
        }
        const doomed = BackupFiles.toPrune(names, kept);
        for (const name of doomed) {
            unlinkSync(join(folder, name));
        }
        return doomed.length;
    }
}
