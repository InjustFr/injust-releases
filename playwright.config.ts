import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: 'tests/e2e',
    timeout: 30_000,
    expect: { timeout: 5_000 },
    workers: 2,
    retries: 0,
    reporter: [['list'], ['html', { open: 'never', outputFolder: 'tests/e2e/report' }]],
    use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', testIdAttribute: 'data-test' },
});
