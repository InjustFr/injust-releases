import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';
import type { Logger } from '../../Application/Logger';

export const LOG_MAX_BYTES = 1024 * 1024;
export const LOG_FILES_KEPT = 3;

export class FileLogger implements Logger {
    readonly path: string;

    constructor(
        private readonly folder: string,
        private readonly maxBytes: number = LOG_MAX_BYTES,
    ) {
        this.path = join(folder, 'main.log');
    }

    info(message: string): void {
        this.write('info', message);
    }

    error(message: string, error?: unknown): void {
        const detail = error instanceof Error ? `\n${error.stack ?? error.message}` : error === undefined ? '' : `\n${inspect(error)}`;
        this.write('error', `${message}${detail}`);
    }

    private write(level: string, message: string): void {
        try {
            mkdirSync(this.folder, { recursive: true });
            this.rotate();
            appendFileSync(this.path, `${new Date().toISOString()} ${level} ${message}\n`);
        } catch {
            return;
        }
    }

    private rotate(): void {
        if (!existsSync(this.path) || statSync(this.path).size < this.maxBytes) {
            return;
        }
        for (let index = LOG_FILES_KEPT - 1; index >= 1; index -= 1) {
            const from = index === 1 ? this.path : join(this.folder, `main.${String(index - 1)}.log`);
            const to = join(this.folder, `main.${String(index)}.log`);
            if (existsSync(from)) {
                renameSync(from, to);
            }
        }
    }
}
