import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface TempDir {
    path: string;
    join(...parts: string[]): string;
    dispose(): void;
}

export function createTempDir(prefix = 'injust-test-'): TempDir {
    const path = realpathSync.native(mkdtempSync(join(tmpdir(), prefix)));
    return {
        path,
        join: (...parts: string[]) => join(path, ...parts),
        dispose: () => {
            rmSync(path, { recursive: true, force: true });
        },
    };
}
