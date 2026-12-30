import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ReleaseSheetView, SheetFieldView } from '../../../../src/contract/views';
import { CatalogRows } from '../../../support/CatalogRows';
import { MediaFixtures } from '../../../support/MediaFixtures';
import { Studio } from '../../../support/Studio';
import { createTempDir } from '../../../support/TempDir';
import { TestKernel } from '../../../support/TestKernel';

const metadata = (songId: string, over: Record<string, unknown> = {}) => ({
    songId,
    versionLabel: null,
    language: null,
    explicit: null,
    instrumental: false,
    previewStartSeconds: null,
    iswc: null,
    publisher: null,
    followPhono: false,
    ...over,
});

const fields = (sheet: ReleaseSheetView, key: string): SheetFieldView[] =>
    [
        ...sheet.distrokid.fields,
        ...sheet.distrokid.tracks.flatMap((track) => track.fields),
        ...sheet.sacem.works.flatMap((work) => work.fields),
    ].filter((field) => field.key === key);

describe('Release sheet use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let rows: CatalogRows;
    let media: MediaFixtures;

    beforeEach(() => {
        app = TestKernel.boot({ now: '2027-07-01T07:00:00Z' });
        studio = new Studio(app);
        rows = new CatalogRows(app.kernel.database);
        media = new MediaFixtures(app.dir.join('files'));
    });

    afterEach(() => {
        app.close();
    });

    describe('show-release-sheet', () => {
        it('U10 lists what to fill on a new EP, with nothing personal filled in', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            await studio.addSongs(ep, ['Life’s So Fucked Up', 'She Needs Help']);
            const sheet = await app.data('show-release-sheet', { releaseId: ep });
            expect(sheet.release.title).toBe('Untitled EP');
            expect(fields(sheet, 'release.artist')[0]).toMatchObject({ state: 'missing', copy: null, edit: { type: 'settings-artist' } });
            expect(sheet.distrokid.tracks.map((track) => track.song.title)).toEqual(['Life’s So Fucked Up', 'She Needs Help']);
            expect(sheet.sacem.works).toHaveLength(2);
            expect(sheet.counts).toEqual({ toFill: 18, checks: 4, worksToDeclare: 2 });
            expect((await studio.release(ep)).sheet).toEqual(sheet.counts);
        });

        it('U13 probes the cover and the final masters through their headers, and says when one is missing', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [first = '', second = ''] = await studio.addSongs(ep, ['First', 'Second']);
            const cover = rows.link({
                kind: 'artwork',
                target: { type: 'release', id: ep },
                path: media.jpeg('Artwork.jpg', 3000, 3000, 4),
            });
            await app.data('choose-cover', { releaseId: ep, linkId: cover });
            const mp3 = rows.link({ kind: 'master', target: { type: 'song', id: first }, path: media.mp3('First - Master 1.mp3') });
            await app.data('choose-final-master', { songId: first, linkId: mp3 });
            const gone = rows.link({ kind: 'master', target: { type: 'song', id: second }, path: media.path('Second - Master 1.wav') });
            await app.data('choose-final-master', { songId: second, linkId: gone });
            const sheet = await app.data('show-release-sheet', { releaseId: ep });
            expect(fields(sheet, 'release.cover')[0]).toMatchObject({
                state: 'ok',
                copy: 'Artwork.jpg',
                value: { type: 'file', name: 'Artwork.jpg', facts: '3000 × 3000 px, JPEG' },
                checks: [{ key: 'cover.colour', level: 'file', params: { colour: 'cmyk' } }],
            });
            expect(fields(sheet, 'track.audio').map((field) => [field.state, field.checks.map((check) => check.key)])).toEqual([
                ['ok', ['audio.format']],
                ['missing', ['audio.missing']],
            ]);
            rows.unlink(cover);
            const after = await app.data('show-release-sheet', { releaseId: ep });
            expect(fields(after, 'release.cover')[0]).toMatchObject({ state: 'missing', checks: [{ key: 'cover.missing' }] });
        });

        it('U10 the release page counts the fields to fill with the file headers, like the sheet', async () => {
            const single = await studio.createRelease('First', 'single', '2027-09-17');
            const [song = ''] = await studio.addSongs(single, ['First']);
            const wav = media.wav('first.wav', { rate: 48000, bits: 24, channels: 2, seconds: 222 });
            await app.data('choose-final-master', {
                songId: song,
                linkId: rows.link({ kind: 'master', target: { type: 'song', id: song }, path: wav }),
            });
            const sheet = await app.data('show-release-sheet', { releaseId: single });
            expect(fields(sheet, 'track.duration')[0]).toMatchObject({ state: 'ok', copy: '3:42' });
            expect((await studio.release(single)).sheet).toEqual(sheet.counts);
        });

        it('notes a 22.05 kHz master and a duration that differs from the song’s', async () => {
            const single = await studio.createRelease('First', 'single', '2027-09-17');
            const [song = ''] = await studio.addSongs(single, ['First']);
            await app.data('edit-song', {
                id: song,
                title: 'First',
                bpm: null,
                key: null,
                tuning: null,
                durationSeconds: 10,
                isrc: null,
                notes: null,
            });
            const wav = media.wav('first.wav', { rate: 22050, bits: 16, channels: 2, seconds: 2 });
            await app.data('choose-final-master', {
                songId: song,
                linkId: rows.link({ kind: 'master', target: { type: 'song', id: song }, path: wav }),
            });
            const sheet = await app.data('show-release-sheet', { releaseId: single });
            expect(fields(sheet, 'track.audio')[0]?.checks).toEqual([
                { key: 'audio.rate', level: 'file', params: { rate: '22.05', bits: 16 } },
            ]);
            expect(fields(sheet, 'track.duration')[0]?.checks).toEqual([
                { key: 'duration.mismatch', level: 'note', params: { master: '0:02', song: '0:10' } },
            ]);
            expect(fields(sheet, 'work.attachments')[0]).toMatchObject({ copy: 'first.wav', checks: [] });
        });

        it('U16 offers the SACEM step once every song is declared, and the step’s own command ticks it', async () => {
            const single = await studio.createRelease('First', 'single', '2027-09-17');
            const [song = ''] = await studio.addSongs(single, ['First']);
            expect((await app.data('show-release-sheet', { releaseId: single })).sacem.stepToTick).toBeNull();
            await app.data('record-sacem-declaration', { songId: song, on: '2027-06-30' });
            const sheet = await app.data('show-release-sheet', { releaseId: single });
            expect(sheet.sacem.works).toEqual([]);
            expect(sheet.sacem.declared).toEqual([{ song: { id: song, title: 'First' }, on: '2027-06-30', iswc: null }]);
            const step = (await studio.planStep(single, 'sacem_declared')).id;
            expect(sheet.sacem.stepToTick).toEqual({ stepId: step, title: null });
            await app.data('set-step-status', { stepId: step, status: 'done' });
            expect((await app.data('show-release-sheet', { releaseId: single })).sacem.stepToTick).toBeNull();
        });

        it('refuses an unknown release', async () => {
            expect(await app.invoke('show-release-sheet', { releaseId: '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F' })).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.release' },
            });
        });
    });

    describe('save-release-sheet', () => {
        it('U15 writes the sheet as text at the dialog’s path only, through a part file', async () => {
            const ep = await studio.createRelease('Untitled: EP?', 'ep', '2027-09-17');
            await studio.addSongs(ep, ['First']);
            const folder = app.dir.join('documents');
            mkdirSync(folder);
            writeFileSync(`${folder}/keep.png`, 'png');
            const target = `${folder}/sheet`;
            app.native.dialogs.answerSave(target);
            const saved = await app.data('save-release-sheet', { releaseId: ep });
            expect(saved).toEqual({ canceled: false, file: `${target}.txt` });
            expect(app.native.dialogs.saved).toEqual([{ purpose: 'save-release-sheet', defaultName: 'Untitled EP release sheet.txt' }]);
            const text = readFileSync(`${target}.txt`, 'utf8');
            expect(text).toContain('Release title: Untitled: EP?');
            expect(text.indexOf('DistroKid')).toBeLessThan(text.indexOf('\nSACEM\n'));
            expect(readdirSync(folder).sort()).toEqual(['keep.png', 'sheet.txt']);
        });

        it('writes nothing when the dialog is canceled', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            app.native.dialogs.answerSave(null);
            expect(await app.data('save-release-sheet', { releaseId: ep })).toEqual({ canceled: true });
        });

        it('names the file in French when the app speaks French', async () => {
            await app.data('choose-language', { language: 'fr' });
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const target = app.dir.join('fiche.txt');
            app.native.dialogs.answerSave(target);
            await app.data('save-release-sheet', { releaseId: ep });
            expect(app.native.dialogs.saved[0]?.defaultName).toBe('Fiche de sortie Untitled EP.txt');
            expect(readFileSync(target, 'utf8')).toContain('Titre de la sortie : Untitled EP');
        });
    });

    describe('edit-artist-identity', () => {
        it('U1 stores the artist name and the label, clears them, and the back cover reads the name', async () => {
            const settings = await app.data('edit-artist-identity', { artistName: '  injust ', labelName: '' });
            expect(settings.artist).toEqual({ artistName: 'injust', labelName: null });
            const ep = await studio.createRelease('Untitled EP', 'ep');
            expect((await studio.release(ep)).artistName).toBe('injust');
            expect(fields(await app.data('show-release-sheet', { releaseId: ep }), 'release.artist')[0]?.copy).toBe('injust');
            expect((await app.data('edit-artist-identity', { artistName: null, labelName: null })).artist).toEqual({
                artistName: null,
                labelName: null,
            });
        });
    });

    describe('edit-release-genres', () => {
        it('U2 stores the genres and refuses a secondary genre alone or twice the same', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            expect((await app.data('edit-release-genres', { releaseId: ep, genre: 'Alternative', subgenre: 'Rock' })).genres).toEqual({
                primary: 'Alternative',
                secondary: 'Rock',
            });
            expect(await app.invoke('edit-release-genres', { releaseId: ep, genre: null, subgenre: 'Rock' })).toMatchObject({
                ok: false,
                error: { type: 'release.subgenre_without_genre' },
            });
            expect(await app.invoke('edit-release-genres', { releaseId: ep, genre: 'Rock', subgenre: 'rock' })).toMatchObject({
                ok: false,
                error: { type: 'release.same_genres' },
            });
            expect((await studio.release(ep)).genres).toEqual({ primary: 'Alternative', secondary: 'Rock' });
        });
    });

    describe('edit-song-metadata', () => {
        it('U3 stores the release metadata and shows it on the song page', async () => {
            const song = await studio.createSong('She Needs Help');
            const detail = await app.data(
                'edit-song-metadata',
                metadata(song, {
                    versionLabel: '(Radio Edit)',
                    language: 'fr',
                    explicit: false,
                    previewStartSeconds: 65,
                    iswc: 't 034 524 680 1',
                }),
            );
            expect(detail.metadata).toEqual({
                versionLabel: 'Radio Edit',
                language: 'fr',
                explicit: false,
                instrumental: false,
                previewStartSeconds: 65,
                iswc: 'T-034.524.680-1',
                publisher: null,
                followPhono: false,
            });
        });

        it('U4 refuses an ISWC another song holds, and a bad one', async () => {
            const first = await studio.createSong('First');
            const second = await studio.createSong('Second');
            await app.data('edit-song-metadata', metadata(first, { iswc: 'T-034.524.680-1' }));
            expect(await app.invoke('edit-song-metadata', metadata(second, { iswc: 'T0345246801' }))).toMatchObject({
                ok: false,
                error: { type: 'song.duplicate_iswc', params: { song: 'First', iswc: 'T-034.524.680-1' } },
            });
            expect(await app.invoke('edit-song-metadata', metadata(second, { iswc: 'T0345246802' }))).toMatchObject({
                ok: false,
                error: { type: 'song.invalid_iswc' },
            });
            expect(await app.invoke('edit-song-metadata', metadata(second, { language: 'fra' }))).toMatchObject({
                ok: false,
                error: { type: 'song.unknown_language' },
            });
        });

        it('U3 refuses a preview start past the end, and U5 an instrumental with lyrics or a lyrics writer', async () => {
            const song = await studio.createSong('First');
            await app.data('edit-song', {
                id: song,
                title: 'First',
                bpm: null,
                key: null,
                tuning: null,
                durationSeconds: 100,
                isrc: null,
                notes: null,
            });
            expect(await app.invoke('edit-song-metadata', metadata(song, { previewStartSeconds: 71 }))).toMatchObject({
                ok: false,
                error: { type: 'song.preview_out_of_range', params: { max: '1:10' } },
            });
            await app.data('edit-song-lyrics', { songId: song, lyrics: 'Hello' });
            expect(await app.invoke('edit-song-metadata', metadata(song, { instrumental: true }))).toMatchObject({
                ok: false,
                error: { type: 'song.instrumental_has_lyrics' },
            });
            await app.data('edit-song-lyrics', { songId: song, lyrics: null });
            const me = (
                await app.data('create-contributor', {
                    creditedName: 'Injust',
                    legalName: null,
                    isSelf: true,
                    sacemMember: false,
                    ipi: null,
                    coad: null,
                })
            ).created;
            await app.data('set-song-credits', {
                songId: song,
                writers: [{ contributorId: me, lyrics: true, music: true, shareBp: null }],
                credits: [],
            });
            expect(await app.invoke('edit-song-metadata', metadata(song, { instrumental: true }))).toMatchObject({
                ok: false,
                error: { type: 'song.instrumental_has_lyrics' },
            });
        });
    });

    describe('edit-song-lyrics', () => {
        it('U5 stores the lyrics with LF line ends, clears them, and refuses them on an instrumental', async () => {
            const song = await studio.createSong('First');
            expect((await app.data('edit-song-lyrics', { songId: song, lyrics: 'One  \r\nTwo' })).lyrics).toBe('One\nTwo');
            expect((await app.data('edit-song-lyrics', { songId: song, lyrics: '  ' })).lyrics).toBeNull();
            await app.data('edit-song-metadata', metadata(song, { instrumental: true }));
            expect(await app.invoke('edit-song-lyrics', { songId: song, lyrics: 'Hello' })).toMatchObject({
                ok: false,
                error: { type: 'song.instrumental_has_lyrics' },
            });
        });
    });

    describe('record-sacem-declaration', () => {
        it('U6 records a day up to today and clears it', async () => {
            const song = await studio.createSong('First');
            expect((await app.data('record-sacem-declaration', { songId: song, on: '2027-07-01' })).sacemDeclaredOn).toBe('2027-07-01');
            expect(await app.invoke('record-sacem-declaration', { songId: song, on: '2027-07-02' })).toMatchObject({
                ok: false,
                error: { type: 'song.declared_in_future' },
            });
            expect((await app.data('record-sacem-declaration', { songId: song, on: null })).sacemDeclaredOn).toBeNull();
        });
    });

    describe('export and restore (B7)', () => {
        it('round-trips contributors, writers and credits byte for byte', async () => {
            const song = await studio.createSong('First');
            const me = (
                await app.data('create-contributor', {
                    creditedName: 'Injust',
                    legalName: 'Louis Example',
                    isSelf: true,
                    sacemMember: true,
                    ipi: '00123456789',
                    coad: null,
                })
            ).created;
            await app.data('set-song-credits', {
                songId: song,
                writers: [{ contributorId: me, lyrics: true, music: true, shareBp: 10000 }],
                credits: [{ contributorId: me, role: 'performer', instrument: 'Guitar' }],
            });
            await app.data('edit-song-metadata', metadata(song, { language: 'en', explicit: true }));
            const exported = app.dir.join('export.json');
            app.native.dialogs.answerSave(exported);
            await app.data('export-data', {});
            const document = JSON.parse(readFileSync(exported, 'utf8')) as { tables: Record<string, Record<string, unknown>[]> };
            expect(document.tables['contributors']).toHaveLength(1);
            expect(document.tables['song_writers']).toEqual([
                { song_id: song, contributor_id: me, lyrics: 1, music: 1, share_bp: 10000, position: 0 },
            ]);
            expect(document.tables['song_credits']?.[0]).toMatchObject({
                song_id: song,
                contributor_id: me,
                role: 'performer',
                instrument: 'Guitar',
            });
            const data = createTempDir();
            try {
                const fresh = TestKernel.boot({ userDataDir: data.path });
                fresh.native.dialogs.answerOpen([exported]);
                await fresh.data('restore-from-export', {});
                fresh.kernel.close();
                const restored = TestKernel.boot({ userDataDir: data.path });
                const again = restored.dir.join('again.json');
                restored.native.dialogs.answerSave(again);
                await restored.data('export-data', {});
                const second = JSON.parse(readFileSync(again, 'utf8')) as { tables: Record<string, unknown> };
                for (const table of ['songs', 'contributors', 'song_writers', 'song_credits']) {
                    expect(second.tables[table], table).toEqual(document.tables[table]);
                }
                restored.close();
                fresh.dir.dispose();
            } finally {
                data.dispose();
            }
        });
    });

    it('writes no file through the sheet query or the credits commands', async () => {
        const ep = await studio.createRelease('Untitled EP', 'ep');
        const folder = app.dir.join('files');
        media.png('cover.png', 3000, 3000, 2);
        const before = statSync(media.path('cover.png')).mtimeMs;
        const cover = rows.link({ kind: 'artwork', target: { type: 'release', id: ep }, path: media.path('cover.png') });
        await app.data('choose-cover', { releaseId: ep, linkId: cover });
        await app.data('show-release-sheet', { releaseId: ep });
        expect(readdirSync(folder)).toEqual(['cover.png']);
        expect(statSync(media.path('cover.png')).mtimeMs).toBe(before);
    });
});
