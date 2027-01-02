import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { AudioFixtures } from '../support/AudioFixtures';
import { expect, test } from './support/app';
import { call, toast } from './support/helpers';
import { measureLayout } from './support/measure';

const LONG = 'W'.repeat(120);
const ADDED = 'M'.repeat(120);

const datesOutOfColumn = (page: Page): Promise<string[]> =>
    page.locator('.plan-gutter__date').evaluateAll((dates) =>
        dates
            .filter((date) => {
                const column = date.parentElement?.getBoundingClientRect();
                const range = document.createRange();
                range.selectNodeContents(date);
                const lines = [...range.getClientRects()];
                return column === undefined || lines.some((line) => line.left < column.left - 0.5 || line.right > column.right + 0.5);
            })
            .map((date) => date.textContent),
    );

test('long titles and dates of another year stay inside the smallest window', async ({ app, page }) => {
    const { id } = await call(page, 'create-release', { title: 'Winter', type: 'ep', releaseOn: '2027-01-15', tone: null });
    await call(page, 'add-plan-step', { releaseId: id, title: 'Old', phase: 'production', offsetDays: null, deadline: '2025-09-26' });
    const { plan } = await call(page, 'show-release', { id });
    for (const step of plan.steps) {
        if (step.deadline !== null && step.deadline < '2026-10-01') {
            await call(page, 'set-step-status', { stepId: step.id, status: 'skipped' });
        }
    }
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(720, 560);
    });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(720);
    await page.evaluate((release) => {
        window.location.hash = `#/releases/${release}`;
    }, id);
    await page.getByRole('tab', { name: /^Plan/ }).click();
    await expect(page.locator('.plan-gutter__date').filter({ hasText: '2027' }).first()).toBeVisible();
    const foldedDate = page.locator('.collapsed-weeks__line .plan-gutter__date').first();
    await expect(foldedDate).toBeVisible();
    await expect.poll(() => datesOutOfColumn(page)).toEqual([]);
    await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);

    const today = page.getByRole('separator', { name: /^Today/ });
    const next = /Next: (.+), [^,]+\.$/.exec((await today.getAttribute('aria-label')) ?? '')?.[1] ?? '';
    await page.getByRole('group', { name: next, exact: true }).getByRole('button', { name: next, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Title' }).fill(LONG);
    await dialog.getByRole('textbox', { name: 'Title' }).press('Enter');
    await expect(today).toContainText(LONG);
    const saved = toast(page, 'Saved');
    const dismiss = saved.getByRole('button', { name: 'Dismiss' });
    await expect(dismiss).toBeInViewport({ ratio: 1 });
    await dismiss.click();
    await expect(saved).toBeHidden();
    await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);

    await call(page, 'add-plan-step', { releaseId: id, title: ADDED, phase: 'production', offsetDays: null, deadline: '2026-10-08' });
    await page.evaluate(() => {
        window.location.hash = '#/next';
    });
    await page.getByRole('checkbox', { name: ADDED }).click();
    const ticked = toast(page, ADDED);
    await expect(ticked.getByRole('button', { name: 'Undo' })).toBeInViewport({ ratio: 1 });
    await expect(ticked.getByRole('button', { name: 'Dismiss' })).toBeInViewport({ ratio: 1 });
    await ticked.getByRole('button', { name: 'Undo' }).click();
    await expect(ticked).toBeHidden();
    await page.evaluate((release) => {
        window.location.hash = `#/releases/${release}`;
    }, id);

    await call(page, 'choose-language', { language: 'fr' });
    await page.reload();
    await page.getByRole('tab', { name: /^Plan/ }).click();
    await expect(page.locator('.plan-gutter__date').filter({ hasText: 'janv.' }).first()).toBeVisible();
    for (const [width, height] of [
        [720, 560],
        [1280, 820],
    ] as const) {
        await app.evaluate(
            ({ BrowserWindow }, [w, h]) => {
                BrowserWindow.getAllWindows()[0]?.setContentSize(w, h);
            },
            [width, height] as const,
        );
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
        await expect(foldedDate).toBeVisible();
        await expect.poll(() => datesOutOfColumn(page)).toEqual([]);
        await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
    }
});

const selectsOutOfColumn = (page: Page): Promise<string[]> =>
    page.getByRole('main').evaluate((main) => {
        const boxes = [...main.querySelectorAll('[class*="__opinions"] [role="combobox"]')].map((el) => el.getBoundingClientRect());
        return boxes.slice(1).flatMap((box, index) => {
            const above = boxes[index];
            const sameRow = above !== undefined && Math.abs(box.top - above.top) < 1;
            const aligned = above !== undefined && Math.abs(box.left - above.left) < 1 && Math.abs(box.width - above.width) < 1;
            return sameRow || aligned ? [] : [`${String(box.left)}+${String(box.width)}`];
        });
    });

for (const language of ['en', 'fr'] as const) {
    test(`an idea with a long title and long notes fits the smallest window in ${language}`, async ({ app, page }) => {
        await call(page, 'choose-language', { language });
        const { id } = await call(page, 'create-song', { title: LONG });
        await call(page, 'edit-song', {
            id,
            title: LONG,
            bpm: null,
            key: null,
            tuning: null,
            durationSeconds: null,
            isrc: null,
            notes: `${ADDED}\n${'Try it a tone up. '.repeat(30)}`,
        });
        await call(page, 'choose-song-take', { songId: id, take: 'dislike' });
        await call(page, 'choose-song-closeness', { songId: id, closeness: 'getting_there' });
        await app.evaluate(({ BrowserWindow }) => {
            BrowserWindow.getAllWindows()[0]?.setContentSize(720, 560);
        });
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(720);
        await page.evaluate(() => {
            window.location.hash = '#/songs?state=idea';
        });
        await page.reload();
        await expect(page.locator('.song-table__opinion')).toBeVisible();
        await expect(page.locator('.song-table__notes')).toBeVisible();
        const sideways = (): Promise<number> =>
            page.evaluate(() => Math.max(...[...document.querySelectorAll('html, main')].map((el) => el.scrollWidth - el.clientWidth)));
        await expect.poll(sideways).toBe(0);
        await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(3);
        await expect.poll(() => selectsOutOfColumn(page)).toEqual([]);
        for (const width of [1200, 720]) {
            await app.evaluate(({ BrowserWindow }, w) => {
                BrowserWindow.getAllWindows()[0]?.setContentSize(w, w === 720 ? 560 : 800);
            }, width);
            await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
            await expect.poll(() => selectsOutOfColumn(page)).toEqual([]);
            await expect.poll(sideways).toBe(0);
        }
        await page.locator('[data-song-row] a').click();
        await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(2);
        await expect.poll(() => selectsOutOfColumn(page)).toEqual([]);
        await expect.poll(sideways).toBe(0);
    });
}

test('the idea review keeps a long title, long notes and the docked player inside the smallest window', async ({ app, page, sandbox }) => {
    const bounce = AudioFixtures.toneWav(join(sandbox.root, 'library', 'Long.wav'), { seconds: 30 });
    const { id } = await call(page, 'create-song', { title: LONG });
    await call(page, 'link-files', { target: { type: 'song', id }, paths: [bounce], kind: 'mix' });
    const song = await call(page, 'show-song', { id });
    const { bpm, key, tuning, durationSeconds, isrc } = song;
    await call(page, 'edit-song', { id, title: LONG, bpm, key, tuning, durationSeconds, isrc, notes: 'Long notes. '.repeat(200) });
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(720, 560);
    });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(720);
    await page.evaluate(() => {
        window.location.hash = '#/songs/review';
    });
    await expect(page.getByTestId('player')).toBeVisible();
    await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
    expect(
        await page.evaluate(() => {
            const main = document.getElementById('main');
            return main !== null && main.scrollWidth <= main.clientWidth;
        }),
    ).toBe(true);
    await page.getByRole('main').getByRole('button', { name: 'Close' }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('main').getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
});

test('the Make a single dialog stays inside the smallest window', async ({ app, page }) => {
    const { id } = await call(page, 'create-song', { title: LONG });
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(720, 560);
    });
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(720);
    await page.evaluate((song) => {
        window.location.hash = `#/songs/${song}`;
    }, id);
    await page.locator('#strip-actions').getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Make a single…' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('textbox', { name: 'Title' })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Make single' })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.evaluate(measureLayout)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
});
