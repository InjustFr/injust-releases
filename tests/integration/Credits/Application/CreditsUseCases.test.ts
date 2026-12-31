import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ContributorRequest } from '../../../../src/contract/channels';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

const fields = (over: Partial<ContributorRequest> = {}): ContributorRequest => ({
    creditedName: 'Injust',
    legalName: 'Louis Example',
    isSelf: true,
    sacemMember: true,
    ipi: null,
    coad: null,
    ...over,
});

describe('Credits use cases', () => {
    let app: TestKernel;
    let studio: Studio;

    beforeEach(() => {
        app = TestKernel.boot();
        studio = new Studio(app);
    });

    afterEach(() => {
        app.close();
    });

    const create = async (over: Partial<ContributorRequest> = {}): Promise<string> => {
        const created = (await app.data('create-contributor', fields(over))).created;
        if (created === null) {
            throw new Error('Nothing created');
        }
        return created;
    };

    describe('list-contributors', () => {
        it('starts empty: nobody is credited by default', async () => {
            expect(await app.data('list-contributors', {})).toEqual({ contributors: [], created: null });
        });

        it('lists you first, then by name, with the songs each person is credited on', async () => {
            const guest = await create({ creditedName: 'Zoé', isSelf: false, legalName: null });
            const me = await create();
            const song = await studio.createSong('First');
            await app.data('set-song-credits', {
                songId: song,
                writers: [{ contributorId: guest, lyrics: true, music: false, shareBp: null }],
                credits: [{ contributorId: guest, role: 'featured', instrument: null }],
            });
            const list = await app.data('list-contributors', {});
            expect(list.contributors.map((contributor) => [contributor.id, contributor.songs])).toEqual([
                [me, 0],
                [guest, 1],
            ]);
        });
    });

    describe('create-contributor', () => {
        it('U7 creates a person, normalising the IPI, and returns the new id', async () => {
            const view = await app.data('create-contributor', fields({ ipi: '00 123.456.789', coad: '12345' }));
            expect(view.contributors).toEqual([
                {
                    id: view.created,
                    creditedName: 'Injust',
                    legalName: 'Louis Example',
                    isSelf: true,
                    sacemMember: true,
                    ipi: '00123456789',
                    coad: '12345',
                    songs: 0,
                },
            ]);
        });

        it('creates with the id it is given, so Undo of a delete brings the same person back', async () => {
            expect((await app.data('create-contributor', { id: ID, ...fields() })).created).toBe(ID);
        });

        it('refuses a name already credited ignoring case, a second you, and bad numbers', async () => {
            await create({ creditedName: 'Élodie', isSelf: false });
            expect(await app.invoke('create-contributor', fields({ creditedName: 'élodie', isSelf: false }))).toMatchObject({
                ok: false,
                error: { type: 'contributor.duplicate_name', params: { name: 'Élodie' } },
            });
            await create();
            expect(await app.invoke('create-contributor', fields({ creditedName: 'Other' }))).toMatchObject({
                ok: false,
                error: { type: 'contributor.self_taken', params: { name: 'Injust' } },
            });
            expect(await app.invoke('create-contributor', fields({ creditedName: 'A', isSelf: false, ipi: '1234' }))).toMatchObject({
                ok: false,
                error: { type: 'contributor.invalid_ipi' },
            });
            expect(await app.invoke('create-contributor', fields({ creditedName: 'B', isSelf: false, coad: '12a' }))).toMatchObject({
                ok: false,
                error: { type: 'contributor.invalid_coad' },
            });
            expect(await app.invoke('create-contributor', fields({ creditedName: 'C', isSelf: false, legalName: 'Al' }))).toMatchObject({
                ok: false,
                error: { type: 'contributor.short_legal_name' },
            });
            expect(await app.invoke('create-contributor', fields({ creditedName: '  ' }))).toMatchObject({
                ok: false,
                error: { type: 'validation', violations: [{ path: 'creditedName', key: 'required' }] },
            });
        });
    });

    describe('edit-contributor', () => {
        it('U7 renames a person on every credit at once and keeps the name unique', async () => {
            const me = await create();
            const other = await create({ creditedName: 'Other', isSelf: false });
            const song = await studio.createSong('First');
            await app.data('set-song-credits', {
                songId: song,
                writers: [{ contributorId: me, lyrics: true, music: true, shareBp: null }],
                credits: [],
            });
            await app.data('edit-contributor', { id: me, ...fields({ creditedName: 'injust', ipi: '123456789' }) });
            expect((await studio.song(song)).credits.writers[0]?.contributor).toMatchObject({
                creditedName: 'injust',
                ipi: '123456789',
                songs: 1,
            });
            expect(await app.invoke('edit-contributor', { id: other, ...fields({ creditedName: 'INJUST', isSelf: false }) })).toMatchObject(
                {
                    ok: false,
                    error: { type: 'contributor.duplicate_name' },
                },
            );
            expect(await app.invoke('edit-contributor', { id: ID, ...fields() })).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.contributor' },
            });
        });

        it('U9 refuses making a featured contributor you, changing nothing', async () => {
            const guest = await create({ creditedName: 'Guest', isSelf: false, legalName: null });
            const song = await studio.createSong('First');
            await app.data('set-song-credits', {
                songId: song,
                writers: [],
                credits: [{ contributorId: guest, role: 'featured', instrument: null }],
            });
            expect(
                await app.invoke('edit-contributor', { id: guest, ...fields({ creditedName: 'Guest', legalName: null, isSelf: true }) }),
            ).toMatchObject({ ok: false, error: { type: 'credits.self_featured' } });
            expect((await app.data('list-contributors', {})).contributors[0]).toMatchObject({ creditedName: 'Guest', isSelf: false });
        });
    });

    describe('delete-contributor', () => {
        it('U7 refuses to delete a credited person, with the song count, then deletes once the credits are gone', async () => {
            const me = await create();
            const song = await studio.createSong('First');
            await app.data('set-song-credits', {
                songId: song,
                writers: [],
                credits: [{ contributorId: me, role: 'producer', instrument: null }],
            });
            expect(await app.invoke('delete-contributor', { id: me })).toMatchObject({
                ok: false,
                error: { type: 'contributor.credited', params: { name: 'Injust', songs: 1 } },
            });
            await app.data('set-song-credits', { songId: song, writers: [], credits: [] });
            expect((await app.data('delete-contributor', { id: me })).contributors).toEqual([]);
        });
    });

    describe('set-song-credits', () => {
        it('U8 and U9 replace the song’s writers and credits in one change, in order', async () => {
            const me = await create();
            const guest = await create({ creditedName: 'Guest', isSelf: false, legalName: null });
            const song = await studio.createSong('First');
            const detail = await app.data('set-song-credits', {
                songId: song,
                writers: [
                    { contributorId: guest, lyrics: true, music: false, shareBp: 3333 },
                    { contributorId: me, lyrics: true, music: true, shareBp: 6667 },
                ],
                credits: [
                    { contributorId: me, role: 'performer', instrument: 'Vocals' },
                    { contributorId: me, role: 'performer', instrument: 'Guitar' },
                    { contributorId: guest, role: 'featured', instrument: null },
                ],
            });
            expect(
                detail.credits.writers.map((writer) => [writer.contributor.creditedName, writer.lyrics, writer.music, writer.shareBp]),
            ).toEqual([
                ['Guest', true, false, 3333],
                ['Injust', true, true, 6667],
            ]);
            expect(detail.credits.credits.map((credit) => [credit.contributor.creditedName, credit.role, credit.instrument])).toEqual([
                ['Injust', 'performer', 'Vocals'],
                ['Injust', 'performer', 'Guitar'],
                ['Guest', 'featured', null],
            ]);
            const cleared = await app.data('set-song-credits', { songId: song, writers: [], credits: [] });
            expect(cleared.credits).toEqual({ writers: [], credits: [] });
        });

        it('refuses shares that do not make 100 %, you as your own featured artist, and an unknown person, changing nothing', async () => {
            const me = await create();
            const song = await studio.createSong('First');
            await app.data('set-song-credits', {
                songId: song,
                writers: [{ contributorId: me, lyrics: true, music: true, shareBp: null }],
                credits: [],
            });
            expect(
                await app.invoke('set-song-credits', {
                    songId: song,
                    writers: [{ contributorId: me, lyrics: true, music: true, shareBp: 9000 }],
                    credits: [],
                }),
            ).toMatchObject({ ok: false, error: { type: 'credits.shares_not_100', params: { total: 90 } } });
            expect(
                await app.invoke('set-song-credits', {
                    songId: song,
                    writers: [],
                    credits: [{ contributorId: me, role: 'featured', instrument: null }],
                }),
            ).toMatchObject({ ok: false, error: { type: 'credits.self_featured' } });
            expect(
                await app.invoke('set-song-credits', {
                    songId: song,
                    writers: [{ contributorId: ID, lyrics: true, music: false, shareBp: null }],
                    credits: [],
                }),
            ).toMatchObject({ ok: false, error: { type: 'credits.unknown_contributor' } });
            expect((await studio.song(song)).credits.writers).toHaveLength(1);
        });

        it('S6 deletes a song’s writers and credits with the song, never the person', async () => {
            const me = await create();
            const song = await studio.createSong('First');
            await app.data('set-song-credits', {
                songId: song,
                writers: [{ contributorId: me, lyrics: true, music: true, shareBp: null }],
                credits: [],
            });
            await app.data('delete-song', { id: song });
            expect(app.kernel.database.all('SELECT * FROM song_writers')).toEqual([]);
            expect((await app.data('list-contributors', {})).contributors.map((contributor) => contributor.songs)).toEqual([0]);
        });
    });
});
