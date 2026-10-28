import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { insertLegacyVideoSteps } from '../../support/LegacyVideoSteps';
import { writeMp4 } from '../../support/VideoFixtures';
import { launch, mainWindow, type Sandbox } from './app';
import { call } from './helpers';
import { seedDemo, type DemoIds } from './demo';

export const FOOTAGE_NOW = '2027-08-20T09:00:00+02:00';
const SHOOT_DONE = '2027-08-13T18:00:00+02:00';

export const CLIP_NAMES = ['snh_gtr_take1.mov', 'snh_gtr_take2.mov', 'snh perf chorus.mov', 'broll_rain.mov', 'IMG_4411.MOV'] as const;

export interface FootageWorld {
    ids: DemoIds;
    folder: string;
    shootId: string;
}

export function writeShootFolder(sandbox: Sandbox): string {
    const folder = join(sandbox.root, 'Nextcloud', 'Untitled EP', 'Shoot 1');
    for (const name of CLIP_NAMES) {
        writeMp4(
            join(folder, name),
            name.startsWith('IMG') ? { width: 1920, height: 1080, duration: 43_200 } : { width: 1080, height: 1920 },
        );
    }
    return folder;
}

async function videoShootOf(page: Page, releaseId: string): Promise<string> {
    const release = await call(page, 'show-release', { id: releaseId });
    return release.plan.steps.find((step) => step.templateKey === 'video_shoot')?.id ?? '';
}

export async function seedFootage(sandbox: Sandbox): Promise<FootageWorld> {
    const ids = await seedDemo(sandbox);
    insertLegacyVideoSteps(join(sandbox.userData, 'injust-releases.sqlite'), [[ids.ep, 'ep']], new Date(SHOOT_DONE).toISOString());
    const app = await launch(sandbox, { now: SHOOT_DONE });
    try {
        const page = await mainWindow(app);
        const shootId = await videoShootOf(page, ids.ep);
        await call(page, 'set-step-status', { stepId: shootId, status: 'done' });
        return { ids, folder: writeShootFolder(sandbox), shootId };
    } finally {
        await app.close();
    }
}
