import type { Page } from '@playwright/test';
import { launch, mainWindow, type Sandbox } from './app';
import { call } from './helpers';

export const DEMO_NOW = '2027-07-01T09:00:00+02:00';
const SEED_NOW = '2027-06-07T09:00:00+02:00';
const SHOOT_DAY = '2027-06-26T11:00:00+02:00';

export interface DemoIds {
    songs: Record<'dm' | 'lsfu' | 'snh' | 'nge' | 's4' | 's5', string>;
    single: string;
    ep: string;
}

async function shootsDone(page: Page, releaseId: string): Promise<void> {
    const release = await call(page, 'show-release', { id: releaseId });
    for (const step of release.plan.steps) {
        if (step.templateKey === 'photo_shoot' || step.templateKey === 'video_shoot' || step.templateKey === 'shot_list_ready') {
            await call(page, 'set-step-status', { stepId: step.id, status: 'done' });
        }
    }
}

async function seedCatalogue(page: Page): Promise<DemoIds> {
    const song = async (title: string): Promise<string> => (await call(page, 'create-song', { title })).id;
    const songs = {
        dm: await song('Darkest Memories'),
        lsfu: await song('Life’s So Fucked Up'),
        snh: await song('She Needs Help'),
        nge: await song('Never Good Enough'),
        s4: await song('Song 4'),
        s5: await song('Song 5'),
    };
    const old = await call(page, 'create-release', { title: 'Darkest Memories', type: 'single', releaseOn: '2023-03-10', tone: null });
    await call(page, 'add-track', { releaseId: old.id, songId: songs.dm });
    const single = await call(page, 'create-release', {
        title: 'Life’s So Fucked Up',
        type: 'single',
        releaseOn: '2027-07-30',
        tone: null,
    });
    await call(page, 'add-track', { releaseId: single.id, songId: songs.lsfu });
    const ep = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
    for (const id of [songs.lsfu, songs.snh, songs.nge, songs.s4, songs.s5]) {
        await call(page, 'add-track', { releaseId: ep.id, songId: id });
    }
    await call(page, 'attach-single', { id: single.id, parentId: ep.id });
    await call(page, 'start-promotion', { songId: songs.dm, on: '2027-06-07' });
    return { songs, single: single.id, ep: ep.id };
}

async function at<T>(sandbox: Sandbox, now: string, work: (page: Page) => Promise<T>): Promise<T> {
    const app = await launch(sandbox, { now });
    try {
        return await work(await mainWindow(app));
    } finally {
        await app.close();
    }
}

export async function seedDemo(sandbox: Sandbox): Promise<DemoIds> {
    const ids = await at(sandbox, SEED_NOW, seedCatalogue);
    await at(sandbox, SHOOT_DAY, (page) => shootsDone(page, ids.single));
    return ids;
}

export async function openPage(page: Page, hash: string): Promise<void> {
    await page.evaluate((target) => {
        window.location.hash = target;
    }, hash);
}
