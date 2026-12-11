import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect } from '../../../../tests/e2e/support/app';

const evidence = process.env['VERIFY_EVIDENCE'] ?? '.verify/evidence';
export const seen: string[] = [];

export async function shot(page: Page, name: string): Promise<void> {
    seen.push(name);
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(evidence, `tour-${name}.png`) });
}

export async function visit(page: Page, hash: string, heading: string, name: string): Promise<void> {
    await page.evaluate((target) => {
        window.location.hash = target;
    }, hash);
    await expect.soft(page.getByRole('heading', { level: 1, name: heading, exact: true }), `${name}: heading ${heading}`).toBeVisible();
    await shot(page, name);
}

export async function dialog(page: Page, name: string | RegExp, open: () => Promise<void>, shotName: string, role: 'dialog' | 'alertdialog' = 'dialog'): Promise<Locator> {
    await open();
    const found = page.getByRole(role, { name });
    await expect.soft(found, `${shotName}: ${role} ${String(name)}`).toBeVisible();
    await shot(page, shotName);
    await page.keyboard.press('Escape');
    await expect.soft(found, `${shotName}: closes with Esc`).toBeHidden();
    return found;
}

export async function menu(page: Page, trigger: Locator, items: (string | RegExp)[], shotName: string): Promise<void> {
    await trigger.click();
    for (const item of items) {
        await expect.soft(page.getByRole('menuitem', { name: item }), `${shotName}: menu item ${String(item)}`).toBeVisible();
    }
    await shot(page, shotName);
    await page.keyboard.press('Escape');
}

export async function see(page: Page, label: string, ...locators: Locator[]): Promise<void> {
    for (const locator of locators) {
        await expect.soft(locator, label).toBeVisible();
    }
}
