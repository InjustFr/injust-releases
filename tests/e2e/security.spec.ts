import { expect, test } from './support/app';

test('navigating away from the app is blocked', async ({ page }) => {
    const leaving: string[] = [];
    page.on('request', (request) => {
        if (request.url().startsWith('https://example.com')) {
            leaving.push(request.url());
        }
    });
    await page.evaluate(() => {
        window.location.href = 'https://example.com/';
    });
    await page.waitForTimeout(500);
    expect(leaving).toEqual([]);
    await expect.poll(() => page.evaluate(() => document.querySelector('h1')?.textContent ?? null)).toBe('What’s next');
    expect(page.url()).toBe('app://renderer/index.html#/next');
    expect(await page.evaluate(() => window.location.origin)).not.toContain('example.com');
});

test('window.open never opens a window, and only https links go to the default browser', async ({ app, page }) => {
    await app.evaluate(({ shell }) => {
        const opened: string[] = [];
        Object.assign(globalThis, { externalInTest: opened });
        shell.openExternal = (url: string) => {
            opened.push(url);
            return Promise.resolve();
        };
    });
    const results = await page.evaluate(() =>
        ['https://example.com/', 'http://example.com/', 'file:///etc/passwd'].map((url) => window.open(url) === null),
    );
    expect(results).toEqual([true, true, true]);
    await expect
        .poll(() => app.evaluate(() => (globalThis as unknown as { externalInTest: string[] }).externalInTest))
        .toEqual(['https://example.com/']);
    expect(app.windows()).toHaveLength(1);
});
