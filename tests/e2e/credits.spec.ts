import { expect, test } from './support/app';
import { call, toast } from './support/helpers';
import { openPage } from './support/demo';

test('Settings › Artist keeps the people you credit: add, fix an IPI, refuse a delete while credited, delete and undo (U7)', async ({
    page,
}) => {
    const song = await call(page, 'create-song', { title: 'She Needs Help' });
    await openPage(page, '#/settings#artist');
    const artist = page.getByRole('region', { name: 'Artist' });
    await expect(artist.getByText('No one yet.', { exact: false })).toBeVisible();

    await artist.getByRole('button', { name: 'Add a person…' }).click();
    const add = page.getByRole('dialog', { name: 'Add a person' });
    await add.getByRole('textbox', { name: 'Credited name' }).fill('Mastering Person');
    await add.getByRole('textbox', { name: 'Legal name' }).fill('Mastering Person');
    await expect(add.getByText('No email or phone number is kept.')).toBeVisible();
    await add.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(toast(page, 'Added Mastering Person.')).toBeVisible();
    const row = artist.locator('[data-person-row]').filter({ hasText: 'Mastering Person' });
    await expect(row).toContainText('0 songs');

    await row.getByRole('button', { name: /More actions|Mastering Person/u }).click();
    await page.getByRole('menuitem', { name: 'Edit…' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Mastering Person' });
    await edit.getByRole('switch', { name: 'SACEM member' }).click();
    await edit.getByRole('textbox', { name: 'IPI' }).fill('1234');
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(edit.getByText('An IPI is 9 to 11 digits, on the SACEM member card.')).toBeVisible();
    await edit.getByRole('textbox', { name: 'IPI' }).fill('001.234.567.89');
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(edit).toBeHidden();
    await expect(row).toContainText('SACEM member');
    const people = await call(page, 'list-contributors', {});
    const person = people.contributors.find((candidate) => candidate.creditedName === 'Mastering Person');
    expect(person?.ipi).toBe('00123456789');
    const id = person?.id ?? '';

    await call(page, 'set-song-credits', {
        songId: song.id,
        writers: [],
        credits: [{ contributorId: id, role: 'mastering_engineer', instrument: null }],
    });
    await page.reload();
    await expect(row).toContainText('1 song');
    await row.getByRole('button', { name: /More actions|Mastering Person/u }).click();
    await page.getByRole('menuitem', { name: 'Delete…' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(toast(page, 'Remove Mastering Person from the credits first. Songs credited: 1.')).toBeVisible();
    await expect(row).toBeVisible();

    await call(page, 'set-song-credits', { songId: song.id, writers: [], credits: [] });
    await page.reload();
    await expect(row).toContainText('0 songs');
    await row.getByRole('button', { name: /More actions|Mastering Person/u }).click();
    await page.getByRole('menuitem', { name: 'Delete…' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(toast(page, 'Deleted Mastering Person.')).toBeVisible();
    await expect(row).toBeHidden();
    await toast(page, 'Deleted Mastering Person.').getByRole('button', { name: 'Undo' }).click();
    await expect(row).toBeVisible();
    const restored = await call(page, 'list-contributors', {});
    expect(restored.contributors.map((candidate) => [candidate.id, candidate.ipi])).toEqual([[id, '00123456789']]);
});
