import type { ElectronApplication, Page } from '@playwright/test';
import { expect, test } from './support/app';

async function chooseFromNativeMenu(app: ElectronApplication, label: string): Promise<void> {
    await app.evaluate(({ Menu }, wanted) => {
        const original = Menu.buildFromTemplate.bind(Menu);
        Menu.buildFromTemplate = (template) => {
            const menu = original(template);
            const item = template.find((candidate) => candidate.label === wanted);
            menu.popup = (options) => {
                const click = item?.click as (() => void) | undefined;
                click?.();
                options?.callback?.();
            };
            return menu;
        };
    }, label);
}

async function createEp(page: Page): Promise<void> {
    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('button', { name: 'New release' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New release' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Untitled EP');
    await dialog.getByRole('radio', { name: /^EP/ }).click();
    await dialog.getByRole('button', { name: 'No date' }).click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: /18 December 2026/ }).click();
    await expect(dialog.getByRole('button', { name: 'Fri 18 Dec 2026' })).toBeVisible();
    await expect(dialog.getByText('Streaming services refresh their playlists on Fridays.')).toBeHidden();
    await dialog.getByRole('button', { name: 'Create release' }).click();
    await expect(dialog).toBeHidden();
}

test('a new EP shows up in Releases, in the sidebar and on What’s next', async ({ app, page }) => {
    await expect(page.getByText('Nothing scheduled.')).toBeVisible();
    await createEp(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Untitled EP' })).toBeVisible();
    await expect(page.getByText('EP of 0 songs, out Friday 18 December 2026, in 71 days. 2 steps are late.')).toBeVisible();
    await expect(page.getByTestId('toast').filter({ hasText: 'Created Untitled EP.' })).toBeVisible();
    const sidebar = page.getByRole('navigation', { name: 'Navigation' });
    await expect(sidebar.getByRole('link', { name: /Untitled EP/ })).toContainText('Fri 18 Dec, in 71 days');
    await expect(sidebar.getByRole('link', { name: /What’s next, 2 late deadlines/ })).toBeVisible();

    await sidebar.getByRole('link', { name: 'Releases', exact: true }).click();
    await expect(page.getByText('1 coming.')).toBeVisible();
    const shelf = page.getByRole('region', { name: 'Albums and EPs' });
    await expect(shelf.getByRole('link', { name: /Untitled EP/ })).toContainText('EP, Fri 18 Dec 2026');
    await expect(shelf.getByRole('link', { name: /Untitled EP/ })).toContainText('in 71 days');
    await expect(page.getByRole('region', { name: 'Singles' })).toHaveCount(0);

    await sidebar.getByRole('link', { name: /What’s next/ }).click();
    await expect(page.getByText('Thursday 8 October 2026. 2 deadlines are late. 2 are due by Friday.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Late' })).toBeVisible();
    const late = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Photo shoot done' });
    await expect(late).toContainText('13 days late');
    await expect(page.getByRole('separator', { name: 'Today, Thu 8 Oct' })).toBeVisible();
    const thisWeek = page.getByRole('region', { name: 'This week, until Fri 9 Oct' });
    await expect(thisWeek.getByRole('link', { name: 'Final mixes approved' })).toBeVisible();
    await expect(thisWeek.getByRole('checkbox', { name: 'Final mixes approved' })).toBeDisabled();
    await expect(thisWeek.getByRole('link', { name: 'Instrumental versions bounced' })).toBeVisible();

    const box = late.getByRole('checkbox', { name: 'Photo shoot done' });
    await box.click();
    await expect(box).toBeChecked();
    const toast = page.getByTestId('toast').filter({ hasText: 'Marked Photo shoot done as done.' });
    await expect(toast).toBeVisible();
    await expect(late).toBeVisible();
    await expect(sidebar.getByRole('link', { name: /What’s next, 1 late deadline/ })).toBeVisible();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(box).not.toBeChecked();
    await expect(sidebar.getByRole('link', { name: /What’s next, 2 late deadlines/ })).toBeVisible();

    await thisWeek.getByRole('link', { name: 'Instrumental versions bounced' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Untitled EP' })).toBeVisible();
    expect(page.url()).toContain('tab=plan#step-');

    await sidebar.getByRole('link', { name: 'Releases', exact: true }).click();
    await chooseFromNativeMenu(app, 'Delete release…');
    await shelf.getByRole('link', { name: /Untitled EP/ }).click({ button: 'right' });
    const confirm = page.getByRole('alertdialog', { name: 'Delete Untitled EP?' });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Delete release' }).click();
    await expect(page.getByText('Your discography starts here.', { exact: false })).toBeVisible();
    await expect(sidebar.getByText('Nothing scheduled.')).toBeVisible();
});

test('a release date can be set later from What’s next', async ({ app, page }) => {
    await app.evaluate(({ Menu }) => {
        const file = Menu.getApplicationMenu()?.items[1]?.submenu?.items.find((item) => item.accelerator === 'Shift+CmdOrCtrl+N');
        file?.click();
    });
    const dialog = page.getByRole('dialog', { name: 'New release' });
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Untitled album');
    await dialog.getByRole('radio', { name: /^Album/ }).click();
    await dialog.getByRole('button', { name: 'Create release' }).click();
    await expect(page.getByText('No release date yet.')).toBeVisible();

    await page.getByRole('link', { name: /What’s next/ }).click();
    await expect(page.getByText('Thursday 8 October 2026. Nothing is dated yet.')).toBeVisible();
    await expect(page.getByText('Untitled album has no release date yet.')).toBeVisible();
    await page.getByRole('button', { name: 'Set release date' }).click();
    const reschedule = page.getByRole('dialog', { name: 'Set release date' });
    await reschedule.getByRole('button', { name: 'No date' }).click();
    await page.getByRole('button', { name: /14 October 2026/ }).click();
    await expect(reschedule.getByText('That’s a Wednesday. Streaming services refresh their playlists on Fridays.')).toBeVisible();
    await reschedule.getByRole('button', { name: 'Use Fri 16 Oct' }).click();
    await reschedule.getByRole('button', { name: 'Set release date' }).click();
    await expect(
        page.getByTestId('toast').filter({ hasText: 'Release date set to Fri 16 Oct 2026. The plan has 38 steps.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Late' })).toBeVisible();
    await expect(page.getByText('Untitled album has no release date yet.')).toBeHidden();
});
