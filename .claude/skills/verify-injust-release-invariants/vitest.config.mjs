import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
    root: here('../../..'),
    cacheDir: join(tmpdir(), 'formal-injust-releases'),
    test: {
        include: ['.claude/skills/verify-injust-release-invariants/checks/*.test.mjs'],
        environment: 'node',
        pool: 'forks',
        testTimeout: 110_000,
        hookTimeout: 60_000,
    },
});
