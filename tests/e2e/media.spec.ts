import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { LinkReportView } from '../../src/contract/views';
import { AudioFixtures } from '../support/AudioFixtures';
import { expect, test } from './support/app';

interface Fetched {
    status: number;
    type: string | null;
    range: string | null;
}

async function linkFiles(page: Page, paths: string[]): Promise<LinkReportView> {
    return page.evaluate(async (chosen) => {
        const song = await window.injust.invoke('create-song', { title: 'Break Me' });
        if (!song.ok) {
            throw new Error(song.error.type);
        }
        const report = await window.injust.invoke('link-files', { target: { type: 'song', id: song.data.id }, paths: chosen, kind: null });
        if (!report.ok) {
            throw new Error(report.error.type);
        }
        return report.data;
    }, paths);
}

test('the media protocol serves only linked files that can be played or previewed', async ({ app, page, sandbox }) => {
    const folder = join(sandbox.root, 'library', 'Break Me');
    const wav = AudioFixtures.silentWav(join(folder, 'Break Me - Mix 3.wav'), { seconds: 3, rate: 48_000, bits: 24 });
    const aiff = AudioFixtures.silentAiff(join(folder, 'Guitar take.aif'));
    const png = AudioFixtures.tinyPng(join(folder, 'photo.png'));
    const command = AudioFixtures.text(join(folder, 'run.command'), 'echo');
    const report = await linkFiles(page, [wav, aiff, png, command]);
    const [wavLink, aiffLink, pngLink, commandLink] = report.linked;
    expect(report.linked.map((file) => [file.name, file.playable, file.previewable, file.openable])).toEqual([
        ['Break Me - Mix 3.wav', true, false, true],
        ['Guitar take.aif', false, false, true],
        ['photo.png', false, true, true],
        ['run.command', false, false, false],
    ]);

    const fetchFromMain = (url: string, range: string | null = null): Promise<Fetched> =>
        app.evaluate(
            async ({ net }, request) => {
                const response = await net.fetch(request.url, { headers: request.range === null ? {} : { Range: request.range } });
                return {
                    status: response.status,
                    type: response.headers.get('content-type'),
                    range: response.headers.get('content-range'),
                };
            },
            { url, range },
        );

    expect(await fetchFromMain(`injust-media://link/${wavLink?.id ?? ''}`)).toEqual({ status: 200, type: 'audio/wav', range: null });
    expect(await fetchFromMain(`injust-media://link/${wavLink?.id ?? ''}`, 'bytes=0-')).toEqual({
        status: 206,
        type: 'audio/wav',
        range: 'bytes 0-864043/864044',
    });
    expect((await fetchFromMain(`injust-media://link/${pngLink?.id ?? ''}`)).type).toBe('image/png');
    expect((await fetchFromMain(`injust-media://link/${aiffLink?.id ?? ''}`)).status).toBe(415);
    expect((await fetchFromMain(`injust-media://link/${commandLink?.id ?? ''}`)).status).toBe(415);
    for (const url of [
        'injust-media://link/01J9ZQ3W4X5Y6Z7A8B9C0D1E2F',
        'injust-media://link/../../../../etc/passwd',
        `injust-media://link/${encodeURIComponent(wav)}`,
        `injust-media://link/%2e%2e%2f%2e%2e%2f${encodeURIComponent(wav)}`,
        `injust-media://file/${wavLink?.id ?? ''}`,
    ]) {
        expect([url, (await fetchFromMain(url)).status]).toEqual([url, 404]);
    }

    const audio = await page.evaluate(
        (url) =>
            new Promise<{ duration: number; seeked: number }>((resolve, reject) => {
                const element = new Audio();
                element.preload = 'auto';
                element.addEventListener('error', () => {
                    reject(new Error(`media error ${String(element.error?.code)}`));
                });
                element.addEventListener('loadedmetadata', () => {
                    element.currentTime = 1.5;
                });
                element.addEventListener('seeked', () => {
                    resolve({ duration: element.duration, seeked: element.currentTime });
                });
                element.src = url;
            }),
        `injust-media://link/${wavLink?.id ?? ''}`,
    );
    expect(audio.duration).toBeCloseTo(3, 1);
    expect(audio.seeked).toBeCloseTo(1.5, 1);

    const images = await page.evaluate(
        (urls) =>
            Promise.all(
                urls.map(
                    (url) =>
                        new Promise<string>((resolve) => {
                            const image = new Image();
                            image.onload = () => {
                                resolve(`${String(image.naturalWidth)}×${String(image.naturalHeight)}`);
                            };
                            image.onerror = () => {
                                resolve('error');
                            };
                            image.src = url;
                        }),
                ),
            ),
        [`injust-media://link/${pngLink?.id ?? ''}`, 'injust-media://link/01J9ZQ3W4X5Y6Z7A8B9C0D1E2F'],
    );
    expect(images).toEqual(['1×1', 'error']);
    expect(await page.evaluate(async () => (await fetch('injust-media://link/01J9ZQ3W4X5Y6Z7A8B9C0D1E2F')).status)).toBe(404);
});

test('opening a linked file goes through the allowlist, and paths never reach main as write targets', async ({ app, page, sandbox }) => {
    const folder = join(sandbox.root, 'library');
    const aiff = AudioFixtures.silentAiff(join(folder, 'Guitar take.aif'));
    const command = AudioFixtures.text(join(folder, 'run.command'), 'echo');
    const report = await linkFiles(page, [aiff, command]);
    await app.evaluate(({ shell }) => {
        const opened: string[] = [];
        Object.assign(globalThis, { openedInTest: opened });
        shell.openPath = (path: string) => {
            opened.push(path);
            return Promise.resolve('');
        };
    });

    const open = (linkId: string) => page.evaluate((id) => window.injust.invoke('open-linked-file', { linkId: id }), linkId);
    expect(await open(report.linked[0]?.id ?? '')).toEqual({ ok: true, data: null });
    expect(await open(report.linked[1]?.id ?? '')).toEqual({
        ok: false,
        error: { type: 'file.not_openable', params: { name: 'run.command' }, violations: [] },
    });
    expect(await app.evaluate(() => (globalThis as unknown as { openedInTest: string[] }).openedInTest)).toEqual([aiff]);
    expect(await page.evaluate(() => window.injust.invoke('choose-paths', { purpose: 'backup-folder' } as never))).toMatchObject({
        ok: false,
        error: { type: 'validation' },
    });
});

test('a file handed to the page resolves to its path through the preload, ready to link', async ({ page, sandbox }) => {
    const wav = AudioFixtures.silentWav(join(sandbox.root, 'library', 'Dropped mix 1.wav'));
    await page.evaluate(() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.dataset['test'] = 'drop-input';
        document.body.append(input);
    });
    await page.getByTestId('drop-input').setInputFiles(wav);
    const resolved = await page.evaluate(() => {
        const input = document.querySelector<HTMLInputElement>('[data-test="drop-input"]');
        const file = input?.files?.[0];
        return file === undefined ? null : window.injust.pathForFile(file);
    });
    expect(resolved).toBe(wav);
    const report = await linkFiles(page, [resolved ?? '']);
    expect(report.linked.map((file) => [file.name, file.kind, file.version])).toEqual([['Dropped mix 1.wav', 'mix', 1]]);
});
