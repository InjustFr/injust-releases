import { randomUUID } from 'node:crypto';
import { closeSync, constants, fsyncSync, lstatSync, mkdirSync, openSync, renameSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { TASK_FEED_FILE } from '../../../contract/taskFeed';
import type { TaskFeedStore } from '../../Application/Tasks/TaskFeedStore';

export const TASK_FEED_FOLDER = 'super-productivity';

const EXCLUSIVE = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW;

export class NodeTaskFeedStore implements TaskFeedStore {
    private readonly folder: string;

    constructor(userDataDir: string) {
        this.folder = join(userDataDir, TASK_FEED_FOLDER);
    }

    path(): string {
        return join(this.folder, TASK_FEED_FILE);
    }

    write(json: string): Promise<void> {
        try {
            this.writeNow(json);
            return Promise.resolve();
        } catch (error) {
            return Promise.reject(error instanceof Error ? error : new Error(String(error)));
        }
    }

    private writeNow(json: string): void {
        mkdirSync(this.folder, { recursive: true });
        if (!lstatSync(this.folder).isDirectory()) {
            throw new Error(`Not a folder: ${this.folder}`);
        }
        const part = join(this.folder, `.${TASK_FEED_FILE}.${randomUUID()}.part`);
        const descriptor = openSync(part, EXCLUSIVE, 0o644);
        try {
            try {
                writeSync(descriptor, json);
                fsyncSync(descriptor);
            } finally {
                closeSync(descriptor);
            }
            renameSync(part, this.path());
        } catch (error) {
            rmSync(part, { force: true });
            throw error;
        }
    }
}
