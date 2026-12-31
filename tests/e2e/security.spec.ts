import { existsSync } from 'node:fs';
import { join } from 'node:path';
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

test('the page can neither download a file nor open a File System Access picker', async ({ app, page, sandbox }) => {
    await app.evaluate(({ session }) => {
        const downloads: { name: string; prevented: boolean }[] = [];
        Object.assign(globalThis, { downloadsInTest: downloads });
        session.defaultSession.on('will-download', (event, item) => {
            downloads.push({ name: item.getFilename(), prevented: event.defaultPrevented });
        });
    });
    await page.evaluate(() => {
        const save = (href: string, name: string): void => {
            const anchor = document.createElement('a');
            anchor.href = href;
            anchor.download = name;
            document.body.append(anchor);
            anchor.click();
            anchor.remove();
        };
        save(URL.createObjectURL(new Blob(['not a master'], { type: 'audio/wav' })), 'Break Me - Master.wav');
        save('data:text/plain,hello', 'evil.command');
    });
    const reported = () =>
        app.evaluate(() =>
            (globalThis as unknown as { downloadsInTest: { name: string; prevented: boolean }[] }).downloadsInTest.toSorted((a, b) =>
                a.name.localeCompare(b.name),
            ),
        );
    const bothBlocked = [
        { name: 'Break Me - Master.wav', prevented: true },
        { name: 'evil.command', prevented: true },
    ];
    await expect.poll(reported).toEqual(bothBlocked);
    await page.waitForTimeout(300);
    expect(await reported()).toEqual(bothBlocked);
    expect(existsSync(join(sandbox.home, 'Downloads'))).toBe(false);
    expect(
        await page.evaluate(() =>
            ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker'].map((name) => typeof Reflect.get(window, name)),
        ),
    ).toEqual(['undefined', 'undefined', 'undefined']);
});
