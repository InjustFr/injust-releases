import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { AudioFixtures } from '../support/AudioFixtures';
import { expect, test } from './support/app';
import { answerDialogs, call, toast } from './support/helpers';

test('release files: an AIFF opens in the default app, a PNG previews and becomes the cover on the sleeve (F10, R7, §10.16)', async ({
    app,
    page,
    sandbox,
}) => {
    const folder = join(sandbox.root, 'Untitled EP Release');
    mkdirSync(folder);
    const wav = AudioFixtures.silentWav(join(folder, 'Untitled EP - Teaser.wav'));
    const aiff = AudioFixtures.silentAiff(join(folder, 'Guitar take.aif'));
    const png = AudioFixtures.png(join(folder, 'Artwork Untitled EP.png'), 64, 64, 40);
    const { id } = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${id}?tab=files`);
    await expect(page.getByRole('heading', { level: 1, name: 'Untitled EP' })).toBeVisible();
    await app.evaluate(({ shell }) => {
        const opened: string[] = [];
        Object.assign(globalThis, { openedInTest: opened });
        shell.openPath = (path: string) => {
            opened.push(path);
            return Promise.resolve('');
        };
    });

    await answerDialogs(app, [wav, aiff, png]);
    await page.getByRole('main').getByRole('button', { name: 'Link files' }).first().click();
    await expect(page.getByRole('tab', { name: 'Files 3' })).toBeVisible();
    await page.getByRole('region', { name: 'Other' }).getByRole('button', { name: 'Open in default app' }).click();
    await expect.poll(() => app.evaluate(() => (globalThis as unknown as { openedInTest: string[] }).openedInTest)).toEqual([aiff]);

    const thumbnail = page.getByRole('region', { name: 'Artwork' }).getByRole('button', { name: 'Preview Artwork Untitled EP.png' });
    await thumbnail.click();
    const preview = page.getByRole('dialog').getByRole('img', { name: 'Artwork Untitled EP.png' });
    await expect(preview).toBeVisible();
    await expect.poll(() => preview.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBe(64);
    expect(await preview.evaluate((image) => getComputedStyle(image).objectFit)).toBe('contain');
    const band = await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.style.background = 'var(--color-band)';
        document.body.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
    });
    expect(await page.getByRole('dialog').evaluate((popover) => getComputedStyle(popover).backgroundColor)).toBe(band);
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();
    await expect(thumbnail).toBeFocused();

    await page.getByRole('region', { name: 'Artwork' }).getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Use as artwork' }).click();
    await page.getByRole('tab', { name: 'Overview' }).click();
    const cover = page.getByRole('figure', { name: /Untitled EP/ }).getByRole('img', { name: 'Untitled EP artwork' });
    await expect(cover).toBeVisible();
    await expect.poll(() => cover.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBe(64);
    expect((await call(page, 'show-release', { id })).coverLinkId).not.toBeNull();
});

test('Compare loads the mix and the master in two slots (S4, §14.3)', async ({ page, sandbox }) => {
    const folder = join(sandbox.root, 'LSFU');
    const mix = AudioFixtures.toneWav(join(folder, 'LSFU Mix 7.wav'), { amplitude: 0.25 });
    const master = AudioFixtures.toneWav(join(folder, 'LSFU Master 2.wav'), { amplitude: 0.5 });
    const song = (await call(page, 'create-song', { title: 'Life’s So Fucked Up' })).id;
    const report = await call(page, 'link-files', { target: { type: 'song', id: song }, paths: [mix, master], kind: null });
    await call(page, 'choose-final-master', { songId: song, linkId: report.linked[1]?.id ?? null });
    await page.evaluate(() => {
        const created: HTMLAudioElement[] = [];
        const Original = window.Audio;
        const Recording = function (src?: string) {
            const element = new Original(src);
            created.push(element);
            return element;
        } as unknown as typeof Audio;
        Object.assign(window, { Audio: Recording, createdAudio: created });
    });
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/songs/${song}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Life’s So Fucked Up' })).toBeVisible();
    const masters = page.getByRole('region', { name: 'Masters' });
    await masters.getByRole('button', { name: 'Play Master 2' }).click();
    await masters.getByRole('button', { name: 'Compare with mix' }).click();
    await expect(page.getByTestId('player').getByRole('group', { name: 'Compare A and B' })).toBeVisible();
    const loaded = (linkIds: string[]) =>
        page.evaluate(
            (ids) =>
                ids.map((linkId) =>
                    (window as unknown as { createdAudio: HTMLAudioElement[] }).createdAudio.some(
                        (audio) => audio.src.endsWith(linkId) && audio.readyState >= 1,
                    ),
                ),
            linkIds,
        );
    await expect.poll(() => loaded(report.linked.map((link) => link.id))).toEqual([true, true]);
});

test('a mix moves to its stage and back as the same link (F12)', async ({ page, sandbox }) => {
    const folder = join(sandbox.root, 'SNH');
    mkdirSync(folder);
    const rough = AudioFixtures.silentWav(join(folder, 'SNH rough mix.wav'));
    const song = (await call(page, 'create-song', { title: 'She Needs Help' })).id;
    const [link] = (await call(page, 'link-files', { target: { type: 'song', id: song }, paths: [rough], kind: 'mix' })).linked;
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/songs/${song}`);
    await expect(page.getByRole('heading', { level: 1, name: 'She Needs Help' })).toBeVisible();

    const mixes = page.getByRole('region', { name: 'Mixes' });
    await mixes.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Attach to a stage' }).click();
    const dialog = page.getByRole('dialog', { name: 'Attach SNH rough mix.wav to a stage' });
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: /Mixing$/ }).click();
    await dialog.getByRole('button', { name: 'Attach', exact: true }).click();
    await expect(toast(page, 'Attached SNH rough mix.wav to Mixing.')).toBeVisible();
    await expect(mixes).toContainText('Mixing');
    const onStage = (await call(page, 'show-song', { id: song })).stages.find((stage) => stage.key === 'mixing')?.files ?? [];
    expect(onStage.map((file) => [file.id, file.addedAt])).toEqual([[link?.id, link?.addedAt]]);

    await mixes.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Attach to the song' }).click();
    await expect(toast(page, 'Attached SNH rough mix.wav to She Needs Help.')).toBeVisible();
    expect((await call(page, 'show-song', { id: song })).files.map((file) => file.id)).toEqual([link?.id]);
});
