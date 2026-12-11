import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { expect, test } from '../../../../tests/e2e/support/app';
import { toast } from '../../../../tests/e2e/support/helpers';

const evidence = process.env['VERIFY_EVIDENCE'] ?? '.verify/evidence';

test('songs-stages: add a song, find it, open it, tick Ideation', async ({ page, sandbox }) => {
    const nav = page.getByRole('navigation', { name: 'Navigation' });
    await nav.getByRole('link', { name: 'Songs', exact: true }).click();
    await page.getByRole('main').getByRole('button', { name: 'Add song' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add song' });
    await dialog.getByRole('textbox', { name: 'Title' }).fill('She Needs Help');
    await dialog.getByRole('button', { name: 'Add song' }).click();
    await expect(toast(page, 'Added She Needs Help.')).toBeVisible();

    await page.getByRole('searchbox', { name: 'Find a song' }).fill('needs');
    await page.getByRole('table', { name: 'Songs' }).locator('[data-song-row]').first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'She Needs Help' })).toBeVisible();
    await expect(page.getByText('Ideation, stage 1 of 13, 0%.')).toBeVisible();
    await page.screenshot({ path: join(evidence, 'songs-stages-before.png') });

    await page.getByRole('list', { name: 'Stages' }).getByRole('listitem', { name: 'Ideation', exact: true }).getByRole('checkbox', { name: 'Ideation' }).click();
    await expect(page.getByText('Composition, stage 2 of 13, 7%.')).toBeVisible();
    await page.screenshot({ path: join(evidence, 'songs-stages-after.png') });

    const db = new DatabaseSync(join(sandbox.userData, 'injust-releases.sqlite'), { readOnly: true });
    const stored = db
        .prepare(
            "SELECT s.title AS song, st.template_key AS stage, st.status FROM songs s JOIN stages st ON st.song_id = s.id WHERE st.template_key = 'ideation'",
        )
        .all();
    db.close();
    console.log(JSON.stringify(stored));
    expect(stored).toEqual([{ song: 'She Needs Help', stage: 'ideation', status: 'done' }]);
});
