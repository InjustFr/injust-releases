import { expect, test } from './support/app';
import { call } from './support/helpers';

test('Masters delivered ticks itself once every track is mixed and mastered (X1)', async ({ page }) => {
    const ep = (await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null })).id;
    const songs: string[] = [];
    for (const title of ['Break Me', 'She Needs Help', 'Dark Anger']) {
        const song = (await call(page, 'create-song', { title })).id;
        await call(page, 'add-track', { releaseId: ep, songId: song });
        songs.push(song);
    }
    const [first = '', ...others] = songs;
    for (const id of others) {
        const detail = await call(page, 'show-song', { id });
        for (const key of ['mixing', 'mastering']) {
            const stageId = detail.stages.find((candidate) => candidate.key === key)?.id ?? '';
            await call(page, 'set-stage-status', { stageId, status: 'done' });
        }
    }

    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/songs/${first}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Break Me' })).toBeVisible();
    const stages = page.getByRole('list', { name: 'Stages' });
    for (const name of ['Mixing', 'Mastering']) {
        await stages.getByRole('listitem', { name, exact: true }).getByRole('checkbox', { name }).click();
        await expect(stages.getByRole('listitem', { name, exact: true }).getByRole('checkbox', { name })).toBeChecked();
    }

    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${ep}?tab=plan`);
    const delivered = page.locator('[data-plan-row]').filter({ hasText: 'Masters delivered' });
    await expect(delivered).toContainText('3 of 3 mastered');
    await expect(delivered.getByRole('checkbox', { name: 'Masters delivered' })).toBeChecked();
});
