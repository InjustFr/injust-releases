import { mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../../../../src/main/Shared/Domain/Id';
import { MediaRequest } from '../../../../src/main/Shared/Presentation/Protocol/MediaRequest';
import { AudioFixtures } from '../../../support/AudioFixtures';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

describe('injust-media requests (F9)', () => {
    let app: TestKernel;
    let library: LibraryFixture;
    let song: string;

    const linkId = async (path: string, target = { type: 'song', id: song }): Promise<string> => {
        const report = await app.data('link-files', { target, paths: [path], kind: null });
        const id = report.linked[0]?.id;
        if (id === undefined) {
            throw new Error(`Not linked: ${path}`);
        }
        return id;
    };

    const get = (url: string, range: string | null = null, method = 'GET', origin: string | null = null): Promise<Response> =>
        MediaRequest.respond({ url, method, range, origin }, app.kernel.handlers.openLinkedMedia, ['app://renderer']);

    beforeEach(async () => {
        app = TestKernel.boot();
        library = LibraryFixture.build(app.dir.join('home'));
        song = await new Studio(app).createSong('Break Me');
    });

    afterEach(() => {
        app.close();
    });

    it('serves a linked WAV whole or by range, with its content type', async () => {
        const wav = AudioFixtures.silentWav(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 9.wav'), {
            seconds: 0.01,
            bits: 24,
        });
        const id = await linkId(wav);
        const whole = await get(`injust-media://link/${id}`);
        expect([whole.status, whole.headers.get('content-type'), whole.headers.get('content-length')]).toEqual([200, 'audio/wav', '2690']);
        const bytes = new Uint8Array(await whole.arrayBuffer());
        expect(Buffer.from(bytes.slice(0, 4)).toString('ascii')).toBe('RIFF');
        const part = await get(`injust-media://link/${id}`, 'bytes=8-11');
        expect([part.status, part.headers.get('content-range')]).toEqual([206, 'bytes 8-11/2690']);
        expect(Buffer.from(await part.arrayBuffer()).toString('ascii')).toBe('WAVE');
        expect((await get(`injust-media://link/${id}`, 'bytes=5000-')).status).toBe(416);
        const head = await get(`injust-media://link/${id}`, null, 'HEAD');
        expect([head.status, head.body, head.headers.get('content-length')]).toEqual([200, null, '2690']);
        expect((await get(`injust-media://link/${id}`, null, 'POST')).status).toBe(405);
    });

    it('serves a linked PNG for previews', async () => {
        const release = await new Studio(app).createRelease('Darkest Memories', 'single');
        const id = await linkId(join(library.nextcloud, 'Darkest Memories Release', 'Artwork Darkest Memories v2.png'), {
            type: 'release',
            id: release,
        });
        const response = await get(`injust-media://link/${id}`);
        expect([response.status, response.headers.get('content-type'), response.headers.get('x-content-type-options')]).toEqual([
            200,
            'image/png',
            'nosniff',
        ]);
    });

    it('refuses what is not a playable or previewable linked file', async () => {
        const aiff = await linkId(join(library.music, 'Break Me', 'Audio Files', 'Guitar take#01.aif'));
        const folder = await linkId(join(library.music, 'Break Me'));
        const project = await linkId(join(library.music, 'Break Me', 'Break Me.logicx'));
        const release = await new Studio(app).createRelease('Darkest Memories', 'single');
        const xcf = await linkId(join(library.nextcloud, 'cover.xcf'), { type: 'release', id: release });
        for (const id of [aiff, folder, project, xcf]) {
            expect((await get(`injust-media://link/${id}`)).status).toBe(415);
        }
        const gone = AudioFixtures.silentWav(join(library.music, 'Gone.wav'));
        const goneId = await linkId(gone);
        rmSync(gone);
        expect((await get(`injust-media://link/${goneId}`)).status).toBe(404);
        expect((await get(`injust-media://link/${newId<'FileLink'>()}`)).status).toBe(404);
    });

    it('refuses a linked file that was swapped for a symbolic link after it was linked (F9)', async () => {
        const wav = AudioFixtures.silentWav(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 9.wav'));
        const id = await linkId(wav);
        mkdirSync(app.dir.join('home', 'private'));
        const diary = app.dir.join('home', 'private', 'diary.txt');
        writeFileSync(diary, 'SECRET DIARY CONTENTS');
        renameSync(wav, `${wav}.moved`);
        symlinkSync(diary, wav);
        const response = await get(`injust-media://link/${id}`);
        expect(response.status).toBe(404);
        expect(await response.text()).not.toContain('SECRET');
    });

    it('lets the app page read linked media for level matching, and no other origin', async () => {
        const id = await linkId(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
        const fromApp = await get(`injust-media://link/${id}`, null, 'GET', 'app://renderer');
        expect([fromApp.headers.get('access-control-allow-origin'), fromApp.headers.get('vary')]).toEqual(['app://renderer', 'Origin']);
        expect(
            (await get(`injust-media://link/${newId<'FileLink'>()}`, null, 'GET', 'app://renderer')).headers.get(
                'access-control-allow-origin',
            ),
        ).toBe('app://renderer');
        const elsewhere = await get(`injust-media://link/${id}`, null, 'GET', 'https://example.com');
        expect([elsewhere.status, elsewhere.headers.get('access-control-allow-origin')]).toEqual([200, null]);
        expect(MediaRequest.originOf('app://renderer/')).toBe('app://renderer');
        expect(MediaRequest.originOf('http://localhost:5173/')).toBe('http://localhost:5173');
    });

    it('accepts no path, no other host and no traversal', async () => {
        const id = await linkId(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
        const urls = [
            `injust-media://link/${id}/../../etc/passwd`,
            'injust-media://link/../../../../etc/passwd',
            'injust-media://link/%2e%2e%2f%2e%2e%2fetc%2fpasswd',
            `injust-media://file/${id}`,
            `injust-media://link/${id}?path=/etc/passwd`,
            `injust-media://link/${id}%00`,
            `injust-media://link/${encodeURIComponent(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'))}`,
            'injust-media://link/',
            `app://renderer/${id}`,
            'not a url',
        ];
        for (const url of urls) {
            expect([url, (await get(url)).status]).toEqual([url, 404]);
        }
        expect((await get(`injust-media://link/${id}`)).status).toBe(200);
    });
});
