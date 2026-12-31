import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import type { ChannelName, RequestOf, ResponseOf } from '../../src/contract/channels';
import { expect, launch, mainWindow, test } from './support/app';

async function call<C extends ChannelName>(page: Page, channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> {
    const envelope = await page.evaluate(([name, payload]) => window.injust.invoke(name, payload as never), [channel, request] as const);
    if (!envelope.ok) {
        throw new Error(`${channel}: ${envelope.error.type}`);
    }
    return envelope.data;
}

async function answerDialogs(app: ElectronApplication, path: string): Promise<void> {
    await app.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
        dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: chosen });
    }, path);
}

const songTitles = async (page: Page): Promise<string[]> => (await call(page, 'list-songs', {})).songs.map((song) => song.title);

test('backs up to the chosen folder, exports, and restores from the export at the next start', async ({ app, page, sandbox }) => {
    const folder = join(sandbox.home, 'Nextcloud', 'Injust', 'injust-releases-backup');
    mkdirSync(folder, { recursive: true });
    const song = await call(page, 'create-song', { title: 'Break Me' });

    await answerDialogs(app, folder);
    expect((await call(page, 'choose-backup-folder', {})).backup).toMatchObject({ enabled: true, folder });
    const backup = await call(page, 'back-up-now', {});
    expect(backup.file).toBe(join(folder, 'injust-releases-2026-10-08.json'));
    expect(readdirSync(folder)).toEqual(['injust-releases-2026-10-08.json']);

    const exported = join(sandbox.root, 'export');
    await answerDialogs(app, exported);
    expect(await call(page, 'export-data', {})).toEqual({ canceled: false, file: `${exported}.json`, rows: 16 });

    await call(page, 'edit-song', {
        id: song.id,
        title: 'Renamed after the export',
        bpm: null,
        key: null,
        tuning: null,
        durationSeconds: null,
        isrc: null,
        notes: null,
    });
    expect(await songTitles(page)).toEqual(['Renamed after the export']);

    await answerDialogs(app, `${exported}.json`);
    const exited = app.waitForEvent('close');
    const answer = await call(page, 'restore-from-export', {}).catch((error: unknown) => {
        if (error instanceof Error && error.message.includes('Target page, context or browser has been closed')) {
            return 'lost to the exit';
        }
        throw error;
    });
    expect([{ canceled: false }, 'lost to the exit']).toContainEqual(answer);
    await exited;
    expect(existsSync(join(sandbox.userData, 'restore-pending.json'))).toBe(true);

    const again = await launch(sandbox);
    try {
        const restored = await mainWindow(again);
        expect(await songTitles(restored)).toEqual(['Break Me']);
        expect((await call(restored, 'show-session', {})).bootNotice).toMatchObject({ type: 'restored', rows: 16 });
        expect(existsSync(join(sandbox.userData, 'restore-pending.json'))).toBe(false);
        expect(readdirSync(join(sandbox.userData, 'snapshots')).some((name) => name.startsWith('before-restore-'))).toBe(true);
    } finally {
        await again.close();
    }
});

test('backs up once more when quitting after a change', async ({ sandbox }) => {
    const folder = join(sandbox.root, 'backups');
    mkdirSync(folder);
    const first = await launch(sandbox);
    try {
        const window = await mainWindow(first);
        await answerDialogs(first, folder);
        await call(window, 'choose-backup-folder', {});
        await call(window, 'create-song', { title: 'Written just before quitting' });
    } finally {
        await first.close();
    }
    const backup = join(folder, 'injust-releases-2026-10-08.json');
    expect(existsSync(backup)).toBe(true);
    expect(readFileSync(backup, 'utf8')).toContain('Written just before quitting');
    expect(readdirSync(folder)).toEqual(['injust-releases-2026-10-08.json']);
});
