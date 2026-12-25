import type { Page } from '@playwright/test';
import { expect, test } from './support/app';

const DIALOG = '<button id="act">Open</button><div role="dialog" id="pop"><button id="close">Close</button></div>';
const BUTTON = '<button id="act">Save</button>';

async function reported(page: Page, body: string, click: string, script: string): Promise<string[]> {
    await page.route('http://sample.test/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: `<!doctype html><body><p id="text">Text</p>${body}</body>` }),
    );
    await page.goto('http://sample.test/');
    await page.evaluate(() => {
        const losses: string[] = [];
        window.__focusLost = (loss) => {
            losses.push(loss);
            return Promise.resolve();
        };
        Object.assign(window, { losses });
    });
    await page.locator(click).focus();
    await page.evaluate(script);
    return page.evaluate(async () => {
        await window.__focusSettled?.(5000);
        return (window as unknown as { losses: string[] }).losses;
    });
}

for (const [title, body, control, script, loss] of [
    ['a removed control', BUTTON, '#act', 'act.remove()', ['button "Save" was removed on http://sample.test/']],
    ['a disabled control', BUTTON, '#act', 'act.disabled = true', ['button "Save" was disabled on http://sample.test/']],
    ['a closed pop-in', DIALOG, '#close', 'pop.remove()', ['button "Close" lost it when its pop-in closed on http://sample.test/']],
    ['nothing when the opener gets focus back', DIALOG, '#close', 'pop.remove(); setTimeout(() => act.focus())', []],
    ['nothing when a control still there is left', BUTTON, '#act', 'act.blur()', []],
] as const) {
    test(`the focus check reports ${title}`, async ({ page }) => {
        expect(await reported(page, body, control, script)).toEqual(loss);
    });
}

const LIST = `<section id="sample"><ul>
    <li id="one"><button>One</button></li>
    <li id="two"><button>Two</button></li>
    <li id="three"><button>Three</button></li>
</ul><div id="block"><button id="alone">Alone</button></div><button id="after">After</button></section>`;

for (const [title, control, script, next] of [
    ['the next row when its row is removed', '#two button', 'two.remove()', 'Three'],
    ['the next row left when two rows are removed at once', '#one button', 'one.remove(); two.remove()', 'Three'],
    ['the next row left when the row before goes too', '#two button', 'two.remove(); one.remove()', 'Three'],
    ['the row before when the last one is removed', '#three button', 'three.remove()', 'Two'],
    ['the control that takes its place', '#alone', "alone.outerHTML = '<button>New</button>'", 'New'],
    ['the next control when its block is left empty', '#alone', 'alone.remove()', 'After'],
] as const) {
    test(`focus goes to ${title}`, async ({ page }) => {
        await page.locator('#main > *').evaluate((root, html) => {
            root.insertAdjacentHTML('beforeend', html);
        }, LIST);
        await page.locator(control).focus();
        await page.evaluate(script);
        await expect(page.locator('#sample').getByRole('button', { name: next })).toBeFocused();
    });
}

test('focus goes to the main column when the page that held it is left', async ({ page }) => {
    await page.evaluate(() => {
        window.location.hash = '#/nowhere';
    });
    await page.getByRole('button', { name: 'Go to What’s next' }).press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
    await expect(page.locator('#main')).toBeFocused();
});

test('focus stays off the page’s controls when they go after the user left them', async ({ page }) => {
    await page.locator('#main > *').evaluate((root, html) => {
        root.insertAdjacentHTML('beforeend', html);
    }, LIST);
    await page.locator('#two button').focus();
    await page.evaluate(async () => {
        (document.activeElement as HTMLElement).blur();
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        document.getElementById('two')?.remove();
        await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});
