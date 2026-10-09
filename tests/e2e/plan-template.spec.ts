import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, PROJECT_ROOT, test } from './support/app';
import { answerDialogs, call, toast } from './support/helpers';

const NOW = '2027-07-01T09:00:00+02:00';
const FIXTURE = join(PROJECT_ROOT, 'tests', 'support', 'exports', 'v1.json');

async function dropFile(page: Page, target: Locator, path: string): Promise<void> {
    await page.evaluate(() => {
        document.querySelector('[data-test="drop-input"]')?.remove();
        const input = document.createElement('input');
        input.type = 'file';
        input.hidden = true;
        input.dataset['test'] = 'drop-input';
        document.body.append(input);
    });
    await page.getByTestId('drop-input').setInputFiles(path);
    await target.evaluate((element) => {
        const file = document.querySelector<HTMLInputElement>('[data-test="drop-input"]')?.files?.[0];
        if (file === undefined) {
            throw new Error('no file to drop');
        }
        const transfer = new DataTransfer();
        transfer.items.add(file);
        for (const type of ['dragenter', 'dragover', 'drop']) {
            element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
        }
    });
}

async function openPlan(page: Page, title: string): Promise<string> {
    const releases = await call(page, 'list-releases', {});
    const id = releases.releases.find((release) => release.title === title)?.id ?? '';
    await page.evaluate((target) => {
        window.location.hash = `#/releases/${target}?tab=plan`;
    }, id);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    return id;
}

test('a plan made before the shoots gets the new steps release by release, the past ones skipped', async () => {
    test.setTimeout(90_000);
    const sandbox = createSandbox();
    try {
        const first = await launch(sandbox, { now: NOW });
        const exited = first.waitForEvent('close');
        try {
            const page = await mainWindow(first);
            await page.getByRole('link', { name: 'Settings' }).click();
            await answerDialogs(first, [FIXTURE]);
            await page.getByRole('region', { name: 'Data' }).getByRole('button', { name: 'Restore from export…' }).click();
            await page
                .getByRole('alertdialog', { name: 'Restore from an export?' })
                .getByRole('button', { name: 'Choose an export…' })
                .click();
            await exited;
        } catch (error) {
            await first.close();
            throw error;
        }

        const app = await launch(sandbox, { now: NOW });
        try {
            const page = await mainWindow(app);
            const single = await openPlan(page, 'Life’s So Fucked Up');
            const banner = page.getByRole('status').filter({ hasText: 'The plan template has 10 new steps' });
            await expect(banner).toContainText('The plan template has 10 new steps: shoots, clips and release-week checks.');
            await banner.getByRole('button', { name: 'Review the new steps…' }).click();

            const dialog = page.getByRole('dialog', { name: 'Add the new steps' });
            await expect(dialog).toContainText('Life’s So Fucked Up gets these steps from the current template.');
            const boxes = dialog.getByRole('checkbox');
            await expect(boxes).toHaveCount(10);
            await expect(dialog.getByRole('checkbox', { name: 'Shot list and hooks written' })).toHaveAttribute('aria-checked', 'false');
            await expect(dialog.getByRole('checkbox', { name: 'Photo shoot done' })).toHaveAttribute('aria-checked', 'false');
            await expect(dialog.getByRole('checkbox', { name: 'Video shoot done' })).toHaveAttribute('aria-checked', 'false');
            await expect(dialog.getByRole('checkbox', { name: 'Spotify Clips added' })).toHaveAttribute('aria-checked', 'true');
            await expect(dialog.getByTestId('template-step-photo_shoot')).toContainText('already past');
            await expect(dialog).toContainText('7 to do, 3 skipped.');
            await dialog.getByRole('button', { name: 'Video shoot done' }).click();
            await expect(dialog).toContainText('Vertical 9:16, with the master playing loud for sync.');
            await dialog.getByRole('checkbox', { name: 'Video shoot done' }).click();
            await expect(dialog).toContainText('8 to do, 2 skipped.');
            await dialog.getByRole('button', { name: 'Add steps' }).click();
            await expect(toast(page, 'Added 10 steps to the plan, 8 of them to do.')).toBeVisible();
            await expect(dialog).toBeHidden();
            await expect(banner).toBeHidden();

            const plan = await call(page, 'show-release', { id: single });
            const status = (key: string) =>
                plan.plan.steps.filter((step) => step.templateKey === key).map((step) => [step.status, step.overdue]);
            expect(status('shot_list_ready')).toEqual([['skipped', false]]);
            expect(status('photo_shoot')).toEqual([['skipped', false]]);
            expect(status('video_shoot')).toEqual([['todo', true]]);
            expect(status('promo_checkpoint')).toEqual([['todo', false]]);
            expect(plan.plan.templateUpdate).toBeNull();

            const ep = await openPlan(page, 'Untitled EP');
            const epBanner = page.getByRole('status').filter({ hasText: 'The plan template has 9 new steps' });
            await epBanner.getByRole('button', { name: 'Review the new steps…' }).click();
            const epDialog = page.getByRole('dialog', { name: 'Add the new steps' });
            await expect(epDialog.getByRole('checkbox')).toHaveCount(9);
            const ticked = epDialog.getByRole('checkbox', { checked: true });
            for (let left = await ticked.count(); left > 0; left -= 1) {
                await ticked.first().click();
                await expect(ticked).toHaveCount(left - 1);
            }
            await expect(epDialog).toContainText('0 to do, 9 skipped.');
            await epDialog.getByRole('button', { name: 'Add steps' }).click();
            await expect(toast(page, 'Added 9 steps to the plan, 0 of them to do.')).toBeVisible();
            const epPlan = await call(page, 'show-release', { id: ep });
            const added = epPlan.plan.steps.filter((step) =>
                [
                    'shot_list_ready',
                    'video_shoot',
                    'spotify_clips_added',
                    'release_week_ready',
                    'official_sound_live',
                    'lyrics_synced',
                    'post_release_shoot',
                    'second_batch_edited',
                    'promo_checkpoint',
                ].includes(step.templateKey ?? ''),
            );
            expect(added.map((step) => step.status)).toEqual(Array.from({ length: 9 }, () => 'skipped'));

            await call(page, 'set-step-status', {
                stepId: added.find((step) => step.templateKey === 'video_shoot')?.id ?? '',
                status: 'todo',
            });
            const shoot = (await call(page, 'show-release', { id: ep })).plan.steps.find((step) => step.templateKey === 'video_shoot');
            const footage = join(sandbox.home, 'Nextcloud', 'Injust', 'Rushes EP');
            mkdirSync(footage, { recursive: true });
            const clip = join(footage, 'Playthrough take 3.mp4');
            writeFileSync(clip, Buffer.from([0, 0, 0, 24, 102, 116, 121, 112]));
            await call(page, 'link-files', { target: { type: 'plan_step', id: shoot?.id ?? '' }, paths: [footage], kind: null });
            await openPlan(page, 'Untitled EP');
            const row = page.locator(`#step-${shoot?.id ?? ''}`);
            await expect(row).toContainText('Same day as Life’s So Fucked Up’s Post-release shoot done: one session can cover both.');
            await expect(row).toContainText('To film: She Needs Help, Never Good Enough and Life’s So Fucked Up.');
            await dropFile(page, row, clip);
            await expect(row.getByRole('button', { name: /Playthrough take 3/u })).toBeVisible();
            const files = (await call(page, 'show-release', { id: ep })).plan.steps.find((step) => step.id === shoot?.id)?.files ?? [];
            expect(files.map((file) => [file.kind, file.fileType, file.playable, file.previewable, file.openable])).toEqual(
                expect.arrayContaining([
                    ['folder', 'folder', false, false, true],
                    ['visual', 'video', false, false, true],
                ]),
            );
            await expect(page.locator('audio[src], img[src^="injust-media"]')).toHaveCount(0);
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
