import { defineConfig } from '@playwright/test';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../../..');

export default defineConfig({
    testDir: root,
    testMatch: '**/*.verify.ts',
    outputDir: join(root, '.verify/results'),
    timeout: 120_000,
    expect: { timeout: 5_000 },
    workers: 1,
    retries: 0,
    reporter: 'list',
    use: { testIdAttribute: 'data-test', actionTimeout: 8_000 },
});
