import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { MediaFixtures } from '../support/MediaFixtures';
import { createSandbox, expect, launch, mainWindow, test } from './support/app';
import { answerDialogs, call, toast } from './support/helpers';
import { DEMO_NOW, openPage } from './support/demo';

const field = (page: Page, key: string): Locator => page.locator(`[data-sheet-field][data-field="${key}"]`);

async function recordCopies(page: Page): Promise<void> {
    await page.evaluate(() => {
        const copies: string[] = [];
        Object.defineProperty(window, 'sheetCopies', { value: copies });
        navigator.clipboard.writeText = (text: string) => {
            copies.push(text);
            return Promise.resolve();
        };
    });
}

const lastCopy = (page: Page): Promise<string> =>
    page.evaluate(() => (window as unknown as { sheetCopies: string[] }).sheetCopies.at(-1) ?? '');

test('the release sheet fills from its fields, copies exact values and ticks the SACEM step (U1–U16)', async () => {
    test.setTimeout(120_000);
    const sandbox = createSandbox();
    const app = await launch(sandbox, { now: DEMO_NOW });
    try {
        const page = await mainWindow(app);
        await recordCopies(page);
        const media = new MediaFixtures(join(sandbox.root, 'library'));
        const ep = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
        const snh = (await call(page, 'add-new-song-to-release', { releaseId: ep.id, title: 'She Needs Help' })).tracks[0]?.song.id ?? '';
        const nge =
            (await call(page, 'add-new-song-to-release', { releaseId: ep.id, title: 'Never Good Enough' })).tracks[1]?.song.id ?? '';
        const cover = media.png('Untitled EP/cover.png', 3000, 3000, 2);
        const covers = await call(page, 'link-files', { target: { type: 'release', id: ep.id }, paths: [cover], kind: 'artwork' });
        await call(page, 'choose-cover', { releaseId: ep.id, linkId: covers.linked[0]?.id ?? '' });
        const master = media.wav('She Needs Help/SNH Master.wav', { rate: 48000, bits: 24, channels: 2, seconds: 222 });
        const masters = await call(page, 'link-files', { target: { type: 'song', id: snh }, paths: [master], kind: 'master' });
        await call(page, 'choose-final-master', { songId: snh, linkId: masters.linked[0]?.id ?? null });

        await openPage(page, `#/releases/${ep.id}?tab=sheet`);
        await expect(page.getByRole('tab', { name: /Sheet \d+ to fill/u })).toBeVisible();
        await expect(field(page, 'release.cover')).toContainText('cover.png, 3000 × 3000 px, PNG');
        await expect(field(page, 'release.cover')).toContainText('DistroKid asks for a JPEG.');
        await expect(field(page, 'track.audio').first()).toContainText('SNH Master.wav, WAV, 48 kHz, 24-bit, 3:42');

        await expect(field(page, 'release.artist')).toContainText('Not set');
        await field(page, 'release.artist').getByRole('button', { name: 'Edit Artist' }).click();
        const artistName = page.getByRole('textbox', { name: 'Artist name' });
        await expect(artistName).toBeFocused();
        await artistName.fill('injust');
        await artistName.press('Tab');
        await expect(toast(page, 'Saved.')).toBeVisible();
        await page.goBack();
        await expect(field(page, 'release.artist')).toContainText('injust');
        await field(page, 'release.artist').getByRole('button', { name: 'Copy Artist' }).click();
        await expect.poll(() => lastCopy(page)).toBe('injust');
        await field(page, 'release.title').focus();
        await page.keyboard.press('c');
        await expect.poll(() => lastCopy(page)).toBe('Untitled EP');

        await field(page, 'release.genre').getByRole('button', { name: 'Edit Primary genre' }).click();
        const genres = page.getByRole('dialog', { name: 'Genres: Untitled EP' });
        await genres.getByRole('combobox', { name: 'Primary genre' }).fill('Alternative');
        await page.getByRole('option', { name: 'Alternative' }).click();
        await genres.getByRole('button', { name: 'Save' }).click();
        await expect(field(page, 'release.genre')).toContainText('Alternative');

        await field(page, 'track.songwriters')
            .first()
            .getByRole('button', { name: /^Edit Songwriters/u })
            .click();
        const credits = page.getByRole('dialog', { name: 'Credits: She Needs Help' });
        await expect(credits).toBeVisible();
        await credits.getByRole('button', { name: 'Credit yourself…' }).click();
        const self = page.getByRole('dialog', { name: 'Credit yourself' });
        await expect(self.getByRole('textbox', { name: 'Credited name' })).toHaveValue('injust');
        await self.getByRole('textbox', { name: 'Legal name' }).fill('Louis Example');
        await self.getByRole('button', { name: 'Add these roles' }).click();
        await expect(self).toBeHidden();
        await expect(credits.locator('[data-credit-row]')).toHaveCount(6);
        await credits.getByRole('button', { name: 'Save' }).click();
        await expect(toast(page, 'Saved the credits of She Needs Help.')).toBeVisible();
        await expect(field(page, 'track.songwriters').first()).toContainText('Louis Example');
        await expect(field(page, 'track.producer').first()).toContainText('injust');

        await field(page, 'track.songwriters')
            .first()
            .getByRole('button', { name: /^Edit Songwriters/u })
            .click();
        await expect(credits).toBeVisible();
        await credits.getByRole('button', { name: 'Add a writer' }).click();
        const person = credits.locator('[data-writer-row]').nth(1).getByRole('combobox', { name: 'Person' });
        await person.fill('Other Writer');
        await page.getByRole('option', { name: 'New person: “Other Writer”…' }).click();
        const contributor = page.getByRole('dialog', { name: 'Add a person' });
        await expect(contributor.getByRole('textbox', { name: 'Credited name' })).toHaveValue('Other Writer');
        await contributor.getByRole('button', { name: 'Add' }).click();
        await expect(contributor).toBeHidden();
        await expect(person).toHaveValue('Other Writer');
        await credits.getByRole('textbox', { name: 'PHONO share of injust' }).fill('50');
        await credits.getByRole('textbox', { name: 'PHONO share of Other Writer' }).fill('40');
        await expect(credits.getByText('The shares add up to 90.00 %.')).toBeVisible();
        await credits.getByRole('button', { name: 'Save' }).click();
        await expect(credits.getByText('The shares add up to 90 %. They must make 100 %.')).toBeVisible();
        await credits.getByRole('button', { name: 'Cancel' }).click();
        await expect(credits).toBeHidden();

        await field(page, 'track.language').first().getByRole('button', { name: 'Edit Language' }).click();
        const info = page.getByRole('dialog', { name: 'Release info: She Needs Help' });
        await expect(info.getByRole('combobox', { name: 'Language' })).toBeFocused();
        await info.getByRole('combobox', { name: 'Language' }).fill('French');
        await page.getByRole('option', { name: /^French/u }).click();
        await info.getByText('Explicit lyrics', { exact: true }).click();
        await expect(page.getByRole('listbox')).toBeHidden();
        await info.getByRole('button', { name: 'No', exact: true }).click();
        await info.getByRole('textbox', { name: 'Preview start' }).fill('1:05');
        await info.getByRole('button', { name: 'Save' }).click();
        await expect(toast(page, 'Saved the release info of She Needs Help.')).toBeVisible();
        await expect(field(page, 'track.language').first()).toContainText('French');
        await expect(field(page, 'track.explicit').first()).toContainText('No');
        await expect(field(page, 'track.preview').first()).toContainText('1:05');
        await field(page, 'track.preview').first().getByRole('button', { name: 'Copy Preview start' }).click();
        await expect.poll(() => lastCopy(page)).toBe('1:05');

        await field(page, 'track.lyrics').first().getByRole('button', { name: 'Edit Lyrics' }).click();
        const lyrics = page.getByRole('textbox', { name: 'Lyrics' });
        await expect(lyrics).toBeFocused();
        await lyrics.fill('[Chorus]\nShe needs help');
        await lyrics.blur();
        await expect(page.getByText('Remove section labels such as “[Chorus]”.')).toBeVisible();
        await page.goBack();
        await expect(field(page, 'track.lyrics').first()).toContainText('2 lines.');
        const lyricsRow = field(page, 'track.lyrics').first();
        await lyricsRow.focus();
        await page.keyboard.press('Tab');
        const show = lyricsRow.getByRole('button', { name: 'Show' });
        await expect(show).toBeFocused();
        await expect(show).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('Enter');
        await expect(lyricsRow.getByRole('button', { name: 'Hide' })).toHaveAttribute('aria-expanded', 'true');
        await expect(lyricsRow.getByText('She needs help')).toBeVisible();

        for (const title of ['She Needs Help', 'Never Good Enough']) {
            await page.getByRole('region', { name: title, exact: true }).getByRole('button', { name: 'Mark as declared…' }).click();
            const declare = page.getByRole('dialog', { name: `Declared to SACEM: ${title}` });
            await declare.getByRole('button', { name: 'Mark as declared' }).click();
            await expect(toast(page, `Marked ${title} as declared to SACEM.`)).toBeVisible();
        }
        await page.getByRole('button', { name: 'Tick “Works declared to SACEM”' }).click();
        await expect(toast(page, 'Ticked “Works declared to SACEM”.')).toBeVisible();
        const plan = await call(page, 'show-release', { id: ep.id });
        expect(plan.plan.steps.find((step) => step.templateKey === 'sacem_declared')?.status).toBe('done');
        await expect(page.getByText('2 works declared: She Needs Help and Never Good Enough.')).toBeVisible();
        await page.locator('p').filter({ hasText: '2 works declared' }).getByRole('button', { name: 'Show' }).click();
        await expect(page.getByRole('button', { name: 'Change the declaration day…' })).toHaveCount(2);
        await expect(page.getByRole('button', { name: 'Mark as declared to SACEM…' })).toHaveCount(0);

        const text = join(sandbox.root, 'Untitled EP release sheet.txt');
        await answerDialogs(app, [text]);
        await page.getByRole('button', { name: 'Save as text…' }).click();
        await expect(toast(page, 'Saved the sheet to Untitled EP release sheet.txt.')).toBeVisible();
        expect(readFileSync(text, 'utf8')).toContain('Release title: Untitled EP');

        const before = (await call(page, 'show-song', { id: snh })).credits.credits.length;
        await field(page, 'track.producer').first().getByRole('button', { name: 'Edit Producer' }).click();
        await expect(credits).toBeVisible();
        await credits.locator('[data-credit-row]').first().getByRole('button', { name: 'Remove injust' }).click();
        await credits.getByRole('button', { name: 'Save' }).click();
        await expect.poll(async () => (await call(page, 'show-song', { id: snh })).credits.credits.length).toBe(before - 1);
        await toast(page, 'Saved the credits of She Needs Help.').getByRole('button', { name: 'Undo' }).click();
        await expect.poll(async () => (await call(page, 'show-song', { id: snh })).credits.credits.length).toBe(before);
        expect(nge).not.toBe('');
    } finally {
        await app.close();
        sandbox.dispose();
    }
});

test('every field to fill opens its editor, and every copy button copies the field’s exact text (U10, U14)', async () => {
    test.setTimeout(180_000);
    const sandbox = createSandbox();
    const app = await launch(sandbox, { now: DEMO_NOW });
    try {
        const page = await mainWindow(app);
        await recordCopies(page);
        const ep = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
        const song = (await call(page, 'add-new-song-to-release', { releaseId: ep.id, title: 'She Needs Help' })).tracks[0]?.song.id ?? '';
        await call(page, 'create-contributor', {
            creditedName: 'Other Writer',
            legalName: null,
            isSelf: false,
            sacemMember: true,
            ipi: null,
            coad: null,
        });
        const writer = (await call(page, 'list-contributors', {})).contributors[0]?.id ?? '';
        await call(page, 'set-song-credits', {
            songId: song,
            writers: [{ contributorId: writer, lyrics: true, music: true, shareBp: null }],
            credits: [],
        });
        const hash = `#/releases/${ep.id}?tab=sheet`;
        await openPage(page, hash);
        await expect(page.getByRole('heading', { level: 2, name: 'DistroKid' })).toBeVisible();

        const sheet = await call(page, 'show-release-sheet', { releaseId: ep.id });
        const fields = [
            ...sheet.distrokid.fields,
            ...sheet.distrokid.tracks.flatMap((track) => track.fields),
            ...sheet.sacem.works.flatMap((work) => work.fields),
        ];
        const missing = page.locator('[data-sheet-field] .sheet-field__missing');
        const count = await missing.count();
        expect(count).toBe(fields.filter((candidate) => candidate.state === 'missing').length);
        for (let index = 0; index < count; index += 1) {
            await openPage(page, hash);
            const button = page.locator('[data-sheet-field] .sheet-field__missing').nth(index);
            const key = (await button.locator('xpath=ancestor::*[@data-sheet-field][1]').getAttribute('data-field')) ?? '';
            await button.click();
            await expect
                .poll(async () => (await page.getByRole('dialog').count()) > 0 || !page.url().endsWith(hash), { message: key })
                .toBe(true);
            if ((await page.getByRole('dialog').count()) > 0) {
                await page.keyboard.press('Escape');
                await expect(page.getByRole('dialog')).toHaveCount(0);
            }
        }

        await openPage(page, hash);
        const copies = page.locator('[data-sheet-field] [data-copy]:not([aria-disabled="true"])');
        const texts: string[] = [];
        for (let index = 0; index < (await copies.count()); index += 1) {
            await copies.nth(index).click();
            texts.push(await lastCopy(page));
        }
        expect(texts).toEqual(fields.flatMap((candidate) => (candidate.copy === null ? [] : [candidate.copy])));
    } finally {
        await app.close();
        sandbox.dispose();
    }
});
