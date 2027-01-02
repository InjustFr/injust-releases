import { writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatalogRows } from '../../../support/CatalogRows';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const UNKNOWN_ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

const failure = (type: string, params: Record<string, string | number> = {}) => ({ ok: false, error: { type, params, violations: [] } });

describe('Release use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let rows: CatalogRows;

    beforeEach(() => {
        app = TestKernel.boot();
        studio = new Studio(app);
        rows = new CatalogRows(app.kernel.database);
    });

    afterEach(() => {
        app.close();
    });

    const edit = (id: string, change: Partial<{ title: string; upc: string | null; notes: string | null; tone: string }> = {}) =>
        app.invoke('edit-release', { id, title: 'Untitled EP', upc: null, notes: null, tone: 'berry', ...change });

    describe('list-releases', () => {
        it('lists nothing at first, with today', async () => {
            expect(await app.data('list-releases', {})).toEqual({ today: '2026-10-08', overdueCount: 0, releases: [] });
        });

        it('orders the shelves: undated newest first, upcoming furthest first, then out most recent first', async () => {
            const someday = await studio.createRelease('Someday', 'album');
            app.clock.advance(1000);
            const later = await studio.createRelease('Later', 'single');
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const soon = await studio.createRelease('Soon', 'single', '2027-01-15');
            const old = await studio.createRelease('I’m not okay', 'ep', '2025-05-16');
            const recent = await studio.createRelease('Sick Of Me', 'single', '2026-10-01');
            const list = await app.data('list-releases', {});
            expect(list.releases.map((release) => release.id)).toEqual([later, someday, ep, soon, recent, old]);
        });

        it('summarises each release, its plan and its checks, and counts late steps', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2026-11-13');
            const [song] = await studio.addSongs(ep, ['Life’s So Fucked Up']);
            const single = await studio.promote(ep, song ?? '', '2026-10-30');
            const list = await app.data('list-releases', {});
            expect(list.overdueCount).toBe(22);
            expect(list.releases.find((release) => release.id === ep)).toEqual({
                id: ep,
                title: 'Untitled EP',
                type: 'ep',
                tone: 'berry',
                releaseOn: '2026-11-13',
                out: false,
                daysToGo: 36,
                parent: null,
                trackCount: 1,
                singleCount: 1,
                planCounts: { total: 31, closed: 0, overdue: 10, nextDeadline: '2026-10-09' },
                coverLinkId: null,
                warningCount: 5,
            });
            expect(list.releases.find((release) => release.id === single)).toMatchObject({
                type: 'single',
                tone: 'berry',
                parent: { id: ep, title: 'Untitled EP', type: 'ep', tone: 'berry', releaseOn: '2026-11-13', out: false },
                trackCount: 1,
                singleCount: 0,
                planCounts: { total: 29, closed: 0, overdue: 12 },
            });
        });
    });

    describe('show-release', () => {
        it('shows a new EP with its generated plan and the no-tracks check', async () => {
            const id = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const release = await studio.release(id);
            expect(release).toMatchObject({
                id,
                title: 'Untitled EP',
                type: 'ep',
                releaseOn: '2027-09-17',
                out: false,
                daysToGo: 344,
                today: '2026-10-08',
                upc: null,
                notes: null,
                celebratedAt: null,
                createdAt: '2026-10-08T07:00:00.000Z',
                durationSeconds: null,
                durationsKnown: false,
                tracks: [],
                singles: [],
                nextSingleDate: '2027-07-30',
                nextSingleSlot: 1,
                pitchCandidates: [],
                reusedIsrcs: [],
                deliveredToDistributor: false,
                files: [],
                warnings: [{ code: 'no_tracks', severity: 'warning', params: {} }],
                planCounts: { total: 31, closed: 0, overdue: 0, nextDeadline: '2027-06-11' },
            });
            expect(release.plan.scheduled).toBe(true);
            expect(release.plan.overdueCount).toBe(0);
            expect(release.plan.steps).toHaveLength(31);
            expect(release.plan.templateUpdate).toBeNull();
            expect(release.plan.steps[0]).toEqual({
                id: release.plan.steps[0]?.id,
                templateKey: 'visual_brief',
                title: null,
                notes: null,
                phase: 'visuals',
                offsetDays: -98,
                deadline: '2027-06-11',
                pinnedOn: null,
                templateOffsetDays: -98,
                moved: false,
                status: 'todo',
                completedAt: null,
                overdue: false,
                dueSoon: false,
                deletable: false,
                gate: null,
                files: [],
                shoot: null,
                video: null,
                videoMissing: null,
                review: false,
                clips: null,
            });
            expect(release.plan.steps.find((step) => step.templateKey === 'mix_approved')?.gate).toEqual({
                kind: 'stage',
                stage: 'mixing',
                satisfied: false,
                songs: [],
            });
            expect(release.plan.steps.find((step) => step.templateKey === 'lead_single_out')?.gate).toEqual({
                kind: 'single',
                rank: 1,
                satisfied: false,
                single: null,
            });
            expect(release.plan.steps.at(-1)?.templateKey).toBe('promo_checkpoint');
        });

        it('shows tracks with their songs and singles, the next single date and the checks', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [lsfu = '', snh = ''] = await studio.addSongs(ep, ['Life’s So Fucked Up', 'She Needs Help', 'Never Good Enough']);
            await app.data('edit-song', {
                id: lsfu,
                title: 'Life’s So Fucked Up',
                bpm: null,
                key: null,
                tuning: null,
                durationSeconds: 252,
                isrc: null,
                notes: null,
            });
            const single = await studio.promote(ep, lsfu);
            const release = await studio.release(ep);
            expect(release.tracks.map((track) => [track.position, track.song.title, track.single?.id ?? null])).toEqual([
                [1, 'Life’s So Fucked Up', single],
                [2, 'She Needs Help', null],
                [3, 'Never Good Enough', null],
            ]);
            expect(release.tracks[0]?.song.releases.map((ref) => ref.id)).toEqual([single, ep]);
            expect(release.tracks[1]?.song.id).toBe(snh);
            expect(release.singles.map((summary) => [summary.id, summary.releaseOn, summary.parent?.id])).toEqual([
                [single, '2027-07-30', ep],
            ]);
            expect([release.nextSingleDate, release.nextSingleSlot]).toEqual(['2027-08-20', null]);
            expect(release.pitchCandidates.map((song) => song.title)).toEqual(['She Needs Help', 'Never Good Enough']);
            expect(release.warnings).toEqual([
                { code: 'type_mismatch', severity: 'warning', params: { expected: 'single', count: 3, minutes: 4 } },
                { code: 'durations_missing', severity: 'info', params: { count: 2 } },
            ]);
            expect(release.warningCount).toBe(2);
            expect(release.plan.steps.find((step) => step.templateKey === 'lead_single_out')?.gate).toMatchObject({
                satisfied: false,
                single: { id: single, title: 'Life’s So Fucked Up', releaseOn: '2027-07-30' },
            });
            const shown = await studio.release(single);
            expect(shown).toMatchObject({ type: 'single', parent: { id: ep }, durationSeconds: 252, durationsKnown: true, warnings: [] });
            expect([shown.nextSingleDate, shown.nextSingleSlot]).toEqual([null, null]);
        });

        it('lists the songs already out to reuse their ISRC, and keeps them out of the pitch candidates', async () => {
            const song = await studio.createSong('Life’s So Fucked Up');
            const other = await studio.createSong('She Needs Help');
            const old = await studio.createRelease('Life’s So Fucked Up', 'single', '2026-05-15');
            await studio.addTrack(old, song);
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            await studio.addTrack(ep, song);
            await studio.addTrack(ep, other);
            const release = await studio.release(ep);
            expect(release.pitchCandidates).toEqual([{ id: other, title: 'She Needs Help' }]);
            expect(release.reusedIsrcs).toEqual([
                {
                    song: { id: song, title: 'Life’s So Fucked Up' },
                    isrc: null,
                    firstRelease: {
                        id: old,
                        title: 'Life’s So Fucked Up',
                        type: 'single',
                        tone: 'berry',
                        releaseOn: '2026-05-15',
                        out: true,
                    },
                },
            ]);
            expect(release.warnings.map((warning) => warning.code)).toContain('isrc_to_reuse');
            await app.data('edit-song', {
                id: song,
                title: 'Life’s So Fucked Up',
                bpm: null,
                key: null,
                tuning: null,
                durationSeconds: null,
                isrc: 'FR-X20-26-00012',
                notes: null,
            });
            const updated = await studio.release(ep);
            expect(updated.reusedIsrcs[0]?.isrc).toBe('FRX202600012');
            expect(updated.warnings.map((warning) => warning.code)).not.toContain('isrc_to_reuse');
        });

        it('reports delivery to the distributor once the upload step is done', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            rows.stepStatus(ep, 'distribution_submitted', 'done');
            const release = await studio.release(ep);
            expect(release.deliveredToDistributor).toBe(true);
            expect(release.planCounts.closed).toBe(1);
        });

        it('checks the final masters on disk', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [found = '', lost = ''] = await studio.addSongs(ep, ['Found', 'Lost']);
            const present = app.dir.join('Found - Master 2.wav');
            writeFileSync(present, 'RIFF');
            const presentLink = rows.link({ kind: 'master', target: { type: 'song', id: found }, path: present });
            const lostLink = rows.link({ kind: 'master', target: { type: 'song', id: lost }, path: app.dir.join('Lost - Master 1.wav') });
            await app.data('choose-final-master', { songId: found, linkId: presentLink });
            await app.data('choose-final-master', { songId: lost, linkId: lostLink });
            const release = await studio.release(ep);
            const codes = release.warnings.filter((warning) => warning.code.startsWith('final_master'));
            expect(codes).toEqual([{ code: 'final_master_not_found', severity: 'warning', params: { song: 'Lost', songId: lost } }]);
            expect(release.tracks.map((track) => [track.finalMaster?.id, track.finalMaster?.name, track.finalMaster?.missing])).toEqual([
                [presentLink, 'Found - Master 2.wav', false],
                [lostLink, 'Lost - Master 1.wav', true],
            ]);
            expect(release.tracks.every((track) => track.finalMaster?.final === true)).toBe(true);
        });

        it('reports a missing release and a malformed id', async () => {
            expect(await app.invoke('show-release', { id: UNKNOWN_ID })).toEqual(failure('shared.not_found.release', { id: UNKNOWN_ID }));
            expect(await app.invoke('show-release', { id: 'nope' })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'id', key: 'invalid_id' }] },
            });
        });
    });

    describe('create-release', () => {
        it('creates a release with a normalized title, the next tone and its plan', async () => {
            const first = await app.data('create-release', { title: '  Untitled   EP ', type: 'ep', releaseOn: '2027-09-17', tone: null });
            const second = await app.data('create-release', { title: 'Darkest Memories', type: 'album', releaseOn: null, tone: null });
            const chosen = await app.data('create-release', { title: 'Break Me', type: 'single', releaseOn: null, tone: 'rust' });
            const [ep, album, single] = [await studio.release(first.id), await studio.release(second.id), await studio.release(chosen.id)];
            expect([ep.title, ep.tone, album.tone, single.tone]).toEqual(['Untitled EP', 'berry', 'honey', 'rust']);
            expect([ep.plan.steps.length, album.plan.steps.length, single.plan.steps.length]).toEqual([31, 32, 29]);
            expect(album.plan).toMatchObject({ scheduled: false, overdueCount: 0 });
            expect(album.plan.steps.every((step) => step.deadline === null)).toBe(true);
            expect(rows.count('plan_steps')).toBe(92);
        });

        it('enters a release dated before today as back catalogue: celebrated, with an empty plan', async () => {
            const id = await studio.createRelease('Sick Of Me', 'single', '2023-05-12');
            const release = await studio.release(id);
            expect(release).toMatchObject({ out: true, daysToGo: -1245, celebratedAt: '2026-10-08T07:00:00.000Z' });
            expect(release.plan).toEqual({ scheduled: true, overdueCount: 0, steps: [], templateUpdate: null });
        });

        it('treats a release dated today as release day: plan generated, not yet celebrated', async () => {
            const release = await studio.release(await studio.createRelease('Light In My Darkness', 'single', '2026-10-08'));
            expect(release).toMatchObject({ out: true, daysToGo: 0, celebratedAt: null });
            expect(release.plan.steps).toHaveLength(29);
            expect(release.plan.overdueCount).toBe(19);
        });

        it('validates the request', async () => {
            expect(await app.invoke('create-release', { title: '   ', type: 'ep', releaseOn: null, tone: null })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'title', key: 'required' }] },
            });
            expect(await app.invoke('create-release', { title: 'A', type: 'lp', releaseOn: '17/09/2027', tone: 'red' })).toEqual({
                ok: false,
                error: {
                    type: 'validation',
                    params: {},
                    violations: [
                        { path: 'type', key: 'invalid_choice' },
                        { path: 'releaseOn', key: 'invalid_date' },
                        { path: 'tone', key: 'invalid_choice' },
                    ],
                },
            });
            expect(await app.invoke('create-release', { title: 'A', type: 'ep', releaseOn: '2026-02-30', tone: null })).toEqual(
                failure('shared.invalid_day', { day: '2026-02-30' }),
            );
            expect(rows.count('releases')).toBe(0);
        });
    });

    describe('edit-release', () => {
        it('renames, tags, describes and paints the release', async () => {
            const id = await studio.createRelease('Untitled EP', 'ep');
            const edited = await edit(id, {
                title: 'Darkest Memories',
                upc: ' 0 123456 789012 ',
                notes: ' Ask about vinyl later. ',
                tone: 'moss',
            });
            expect(edited.ok).toBe(true);
            const release = await studio.release(id);
            expect([release.title, release.upc, release.notes, release.tone]).toEqual([
                'Darkest Memories',
                '0123456789012',
                'Ask about vinyl later.',
                'moss',
            ]);
            await edit(id, { upc: '  ' });
            expect((await studio.release(id)).upc).toBeNull();
        });

        it('refuses an invalid UPC and a UPC of another release', async () => {
            const first = await studio.createRelease('Untitled EP', 'ep');
            const second = await studio.createRelease('Darkest Memories', 'album');
            expect(await edit(first, { upc: '12345' })).toEqual(failure('release.invalid_upc', { upc: '12345' }));
            expect((await edit(first, { upc: '123456789012' })).ok).toBe(true);
            expect((await edit(first, { upc: '1234 5678 9012' })).ok).toBe(true);
            expect(await edit(second, { title: 'Darkest Memories', upc: '123456789012' })).toEqual(
                failure('release.duplicate_upc', { upc: '123456789012', release: 'Untitled EP' }),
            );
        });
    });

    describe('reschedule-release', () => {
        const reschedule = (id: string, releaseOn: string | null, shiftSingles = false) =>
            app.invoke('reschedule-release', { id, releaseOn, shiftSingles });

        it('sets, moves and clears the date; the plan follows', async () => {
            const id = await studio.createRelease('Untitled EP', 'ep');
            const scheduled = await reschedule(id, '2027-09-17');
            expect(scheduled.ok && scheduled.data.plan.steps[0]?.deadline).toBe('2027-06-11');
            const moved = await reschedule(id, '2027-09-24');
            expect(moved.ok && moved.data.plan.steps[0]?.deadline).toBe('2027-06-18');
            const cleared = await reschedule(id, null);
            expect(cleared.ok && [cleared.data.releaseOn, cleared.data.plan.scheduled]).toEqual([null, false]);
        });

        it('K8 refuses a single on or after its parent’s day', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song);
            expect(await reschedule(single, '2027-09-17')).toEqual(
                failure('release.single_not_before_parent', { single: 'She Needs Help', parent: 'Untitled EP', day: '2027-09-17' }),
            );
            expect((await reschedule(single, '2027-09-16')).ok).toBe(true);
            expect((await reschedule(single, null)).ok).toBe(true);
        });

        it('K8 refuses to move the parent on or before a single, unless the singles move too', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [lsfu = '', snh = ''] = await studio.addSongs(ep, ['Life’s So Fucked Up', 'She Needs Help']);
            const lead = await studio.promote(ep, lsfu);
            const old = await studio.promote(ep, snh, '2026-09-25');
            expect(await reschedule(ep, '2027-07-30')).toEqual(
                failure('release.single_not_before_parent', { single: 'Life’s So Fucked Up', parent: 'Untitled EP', day: '2027-07-30' }),
            );
            const shifted = await reschedule(ep, '2027-09-24', true);
            expect(shifted.ok && shifted.data.releaseOn).toBe('2027-09-24');
            expect((await studio.release(lead)).releaseOn).toBe('2027-08-06');
            expect((await studio.release(old)).releaseOn).toBe('2026-09-25');
        });

        it('K8 refuses a shift that would put a single on today or earlier', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song, '2026-10-16');
            expect(await reschedule(ep, '2027-09-09', true)).toEqual(
                failure('release.single_shifted_into_past', { single: 'She Needs Help', day: '2026-10-08' }),
            );
            expect((await studio.release(single)).releaseOn).toBe('2026-10-16');
            expect((await studio.release(ep)).releaseOn).toBe('2027-09-17');
        });

        it('shifts nothing when the parent had no date', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song, '2027-07-30');
            expect((await reschedule(ep, '2027-09-17', true)).ok).toBe(true);
            expect((await studio.release(single)).releaseOn).toBe('2027-07-30');
        });

        it('R8 makes a back-catalogue release upcoming again when moved into the future', async () => {
            const id = await studio.createRelease('Sick Of Me', 'single', '2023-05-12');
            const moved = await reschedule(id, '2026-10-16');
            expect(moved.ok && [moved.data.out, moved.data.celebratedAt]).toEqual([false, null]);
        });
    });

    describe('change-release-type', () => {
        const retype = (id: string, type: string) => app.invoke('change-release-type', { id, type });

        it('changes the type and reconciles the plan', async () => {
            const id = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const album = await retype(id, 'album');
            expect(album.ok && [album.data.type, album.data.plan.steps.length]).toEqual(['album', 32]);
            expect(album.ok && album.data.plan.steps.find((step) => step.templateKey === 'mix_approved')?.offsetDays).toBe(-84);
            const single = await retype(id, 'single');
            expect(single.ok && single.data.plan.steps.length).toBe(29);
        });

        it('P5 keeps a dropped to-do template step that has files, with its links', async () => {
            const id = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const shoot = await studio.planStep(id, 'photo_shoot');
            const tracklist = await studio.planStep(id, 'tracklist_reveal');
            rows.link({ kind: 'visual', target: { type: 'plan_step', id: shoot.id }, path: '/Nextcloud/Injust/press-photo.png' });
            const single = await retype(id, 'single');
            const kept = single.ok ? single.data.plan.steps.find((step) => step.templateKey === 'photo_shoot') : undefined;
            expect(kept).toMatchObject({ id: shoot.id, status: 'todo' });
            expect(kept?.files.map((file) => file.name)).toEqual(['press-photo.png']);
            expect(single.ok && single.data.plan.steps.some((step) => step.id === tracklist.id)).toBe(false);
            const back = await retype(id, 'ep');
            expect(back.ok && back.data.plan.steps.filter((step) => step.templateKey === 'photo_shoot').map((step) => step.id)).toEqual([
                shoot.id,
            ]);
            expect(rows.count('file_links')).toBe(1);
        });

        it('keeps an empty back-catalogue plan empty', async () => {
            const id = await studio.createRelease('I’m not okay', 'album', '2025-05-16');
            const ep = await retype(id, 'ep');
            expect(ep.ok && ep.data.plan.steps).toEqual([]);
        });

        it('K9 refuses to turn a single with a parent into an EP, or a release with singles into a single', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song);
            expect(await retype(single, 'ep')).toEqual(failure('release.only_singles_have_parents'));
            expect(await retype(ep, 'single')).toEqual(failure('release.has_singles', { count: 1 }));
            expect((await retype(ep, 'album')).ok).toBe(true);
        });
    });

    describe('delete-release', () => {
        it('R9 deletes the tracklist, plan and links, keeps the songs and makes its singles standalone', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song);
            rows.link({ kind: 'folder', target: { type: 'release', id: ep }, path: '/Nextcloud/Injust/Untitled EP Release' });
            expect(await app.invoke('delete-release', { id: ep })).toEqual({ ok: true, data: null });
            expect(rows.count('releases')).toBe(1);
            expect(rows.planSteps(ep)).toBe(0);
            expect(rows.count('file_links')).toBe(0);
            expect(rows.count('songs')).toBe(1);
            const standalone = await studio.release(single);
            expect([standalone.parent, standalone.releaseOn, standalone.tracks.length, standalone.plan.steps.length]).toEqual([
                null,
                '2027-07-30',
                1,
                29,
            ]);
            expect(await app.invoke('delete-release', { id: ep })).toEqual(failure('shared.not_found.release', { id: ep }));
        });
    });

    describe('tracklist', () => {
        it('K1 appends songs and refuses a song already on the release', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const [a = '', b = ''] = await studio.addSongs(ep, ['Break Me', 'She Needs Help']);
            const release = await studio.release(ep);
            expect(release.tracks.map((track) => [track.position, track.song.id])).toEqual([
                [1, a],
                [2, b],
            ]);
            expect(await app.invoke('add-track', { releaseId: ep, songId: a })).toEqual(
                failure('track.already_on_release', { song: 'Break Me' }),
            );
            expect(await app.invoke('add-track', { releaseId: ep, songId: UNKNOWN_ID })).toEqual(
                failure('shared.not_found.song', { id: UNKNOWN_ID }),
            );
        });

        it('puts a removed track back at its position in one command (Undo)', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const [a = '', b = '', c = ''] = await studio.addSongs(ep, ['A', 'B', 'C']);
            await app.data('remove-track', { releaseId: ep, songId: b });
            const back = await app.data('add-track', { releaseId: ep, songId: b, position: 2 });
            expect(back.tracks.map((track) => [track.position, track.song.id])).toEqual([
                [1, a],
                [2, b],
                [3, c],
            ]);
            await app.data('remove-track', { releaseId: ep, songId: a });
            expect((await app.data('add-track', { releaseId: ep, songId: a, position: 9 })).tracks.map((track) => track.song.id)).toEqual([
                b,
                c,
                a,
            ]);
            expect(await app.invoke('add-track', { releaseId: ep, songId: a, position: 0 })).toMatchObject({
                ok: false,
                error: { type: 'validation' },
            });
        });

        it('K2 puts a song on several releases, and K4 unshelves a shelved song', async () => {
            const song = await studio.createSong('Break Me');
            await app.data('shelve-song', { id: song });
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const live = await studio.createRelease('Live EP', 'ep');
            await studio.addTrack(ep, song);
            await studio.addTrack(live, song);
            const shown = await studio.song(song);
            expect([shown.state, shown.shelvedAt, shown.releases.length]).toEqual(['idea', null, 2]);
        });

        it('adds a new song with its default stages', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const added = await app.data('add-new-song-to-release', { releaseId: ep, title: '  Song   4 ' });
            expect(added.tracks.map((track) => [track.song.title, track.song.state])).toEqual([['Song 4', 'idea']]);
            expect(rows.count('stages')).toBe(13);
            expect(await app.invoke('add-new-song-to-release', { releaseId: ep, title: '' })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'title', key: 'required' }] },
            });
        });

        it('removes a track and renumbers the rest', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const [a = '', b = '', c = ''] = await studio.addSongs(ep, ['A', 'B', 'C']);
            const removed = await app.data('remove-track', { releaseId: ep, songId: a });
            expect(removed.tracks.map((track) => [track.position, track.song.id])).toEqual([
                [1, b],
                [2, c],
            ]);
            expect(await app.invoke('remove-track', { releaseId: ep, songId: a })).toEqual(failure('track.not_on_release', { song: 'A' }));
            expect(rows.count('songs')).toBe(3);
        });

        it('K5 refuses to remove a track carried by a single of the release', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song);
            expect(await app.invoke('remove-track', { releaseId: ep, songId: song })).toEqual(
                failure('track.is_a_single', { song: 'She Needs Help', single: 'She Needs Help' }),
            );
            expect(await app.invoke('remove-track', { releaseId: single, songId: song })).toEqual(
                failure('track.single_needs_its_song', { single: 'She Needs Help', parent: 'Untitled EP' }),
            );
            await app.data('detach-single', { id: single });
            expect((await app.invoke('remove-track', { releaseId: single, songId: song })).ok).toBe(true);
            expect((await app.invoke('remove-track', { releaseId: ep, songId: song })).ok).toBe(true);
        });

        it('K12 lets a single with a parent lose a track as long as one is left', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song);
            const bSide = await studio.createSong('B-side');
            await studio.addTrack(single, bSide);
            expect((await app.invoke('remove-track', { releaseId: single, songId: bSide })).ok).toBe(true);
        });

        it('K12 keeps the song of an attached single first, so it cannot be promoted twice', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['Song A']);
            const single = await studio.promote(ep, song);
            const bSide = await studio.createSong('Song B');
            await studio.addTrack(single, bSide);
            const refused = failure('track.single_needs_its_song', { single: 'Song A', parent: 'Untitled EP' });
            expect(await app.invoke('remove-track', { releaseId: single, songId: song })).toEqual(refused);
            expect(await app.invoke('reorder-tracks', { releaseId: single, songIds: [bSide, song] })).toEqual(refused);
            expect(await app.invoke('promote-track-to-single', { releaseId: ep, songId: song, releaseOn: null })).toEqual(
                failure('release.song_already_single', { song: 'Song A' }),
            );
            expect((await studio.release(single)).tracks.map((track) => track.song.id)).toEqual([song, bSide]);
            expect((await studio.release(ep)).singles.map((summary) => summary.title)).toEqual(['Song A']);
        });

        it('K12 lets an attached single reorder its other tracks, and refuses a song another single carries', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [a = '', b = ''] = await studio.addSongs(ep, ['Song A', 'Song B']);
            const first = await studio.promote(ep, a);
            await studio.promote(ep, b);
            const [c = '', d = ''] = await studio.addSongs(first, ['Song C', 'Song D']);
            expect(
                (await app.data('reorder-tracks', { releaseId: first, songIds: [a, d, c] })).tracks.map((track) => track.song.id),
            ).toEqual([a, d, c]);
            expect(await app.invoke('add-track', { releaseId: first, songId: b })).toEqual(
                failure('release.song_already_single', { song: 'Song B' }),
            );
            expect((await app.invoke('add-new-song-to-release', { releaseId: first, title: 'Song E' })).ok).toBe(true);
        });

        it('K3 reorders the tracks and refuses another list', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const [a = '', b = '', c = ''] = await studio.addSongs(ep, ['A', 'B', 'C']);
            const reordered = await app.data('reorder-tracks', { releaseId: ep, songIds: [c, a, b] });
            expect(reordered.tracks.map((track) => track.song.id)).toEqual([c, a, b]);
            for (const songIds of [
                [a, b],
                [a, a, b],
                [a, b, UNKNOWN_ID],
            ]) {
                expect(await app.invoke('reorder-tracks', { releaseId: ep, songIds })).toEqual(failure('track.order_mismatch'));
            }
            expect(await app.invoke('reorder-tracks', { releaseId: ep, songIds: Array.from({ length: 101 }, () => a) })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'songIds', key: 'too_many' }] },
            });
        });
    });

    describe('make-single-from-song', () => {
        const make = (songId: string, releaseOn: string | null = null, title = 'Break Me') =>
            app.invoke('make-single-from-song', { songId, title, releaseOn });

        const made = async (songId: string, releaseOn: string | null = null, title = 'Break Me') =>
            studio.release((await app.data('make-single-from-song', { songId, title, releaseOn })).id);

        it('K13 creates a standalone single with the next tone, and leaves the song and its EP alone', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['Break Me']);
            const single = await made(song, null, 'Break Me (radio)');
            expect(single).toMatchObject({ title: 'Break Me (radio)', type: 'single', tone: 'honey', releaseOn: null, parent: null });
            expect(single.tracks.map((track) => track.song.id)).toEqual([song]);
            expect([single.plan.scheduled, single.plan.steps.length]).toEqual([false, 29]);
            const shown = await studio.song(song);
            expect([shown.title, shown.releases.length]).toEqual(['Break Me', 2]);
            expect((await studio.attach(single.id, ep)).parent?.id).toBe(ep);
        });

        it.each(['2026-10-08', '2027-01-15', '2023-05-12'])('plans a single dated %s as New release does', async (day) => {
            const expected = await studio.release(await studio.createRelease('Other', 'single', day));
            const single = await made(await studio.createSong('Break Me'), day);
            const steps = (release: typeof single) => release.plan.steps.map((step) => [step.templateKey, step.deadline]);
            expect(steps(single)).toEqual(steps(expected));
            expect(single.celebratedAt).toBe(expected.celebratedAt);
        });

        it('K4 unshelves a shelved song', async () => {
            const song = await studio.createSong('Break Me');
            await app.data('shelve-song', { id: song });
            await made(song);
            expect((await studio.song(song)).shelvedAt).toBeNull();
        });

        it('changes nothing when refused', async () => {
            const song = await studio.createSong('Break Me');
            await app.data('shelve-song', { id: song });
            expect(await make(song, null, ' ')).toMatchObject({ ok: false });
            expect(await make(song, null, 'a'.repeat(121))).toMatchObject({ ok: false });
            expect(await make(song, '2027-02-30')).toMatchObject({ ok: false });
            expect(await make(UNKNOWN_ID)).toMatchObject({ ok: false });
            expect([rows.count('releases'), rows.count('tracks'), rows.count('plan_steps')]).toEqual([0, 0, 0]);
            expect((await studio.song(song)).shelvedAt).not.toBeNull();
        });

        it('refuses a song already on a single', async () => {
            const song = await studio.createSong('Break Me');
            await studio.addTrack(await studio.createRelease('Other', 'single'), song);
            expect(await make(song)).toEqual(failure('release.song_on_single', { song: 'Break Me' }));
            expect(rows.count('releases')).toBe(1);
        });
    });

    describe('promote-track-to-single', () => {
        it('K7 creates a single from a track, on the lead single slot by default', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            await edit(ep, { tone: 'fjord' });
            const [song = ''] = await studio.addSongs(ep, ['Life’s So Fucked Up']);
            const id = await studio.promote(ep, song);
            const single = await studio.release(id);
            expect(single).toMatchObject({
                title: 'Life’s So Fucked Up',
                type: 'single',
                tone: 'fjord',
                releaseOn: '2027-07-30',
                parent: { id: ep },
                celebratedAt: null,
            });
            expect(single.tracks.map((track) => track.song.id)).toEqual([song]);
            expect(single.plan.steps).toHaveLength(29);
            expect(single.plan.steps.find((step) => step.templateKey === 'mix_approved')?.deadline).toBe('2027-06-04');
        });

        it('uses the date given, and enters a past date as an out single with an empty plan', async () => {
            const ep = await studio.createRelease('I’m not okay', 'ep', '2025-05-16');
            const [a = '', b = ''] = await studio.addSongs(ep, ['Sick Of Me', 'Light In My Darkness']);
            const past = await studio.release(await studio.promote(ep, a, '2025-03-14'));
            expect(past).toMatchObject({ releaseOn: '2025-03-14', out: true, celebratedAt: '2026-10-08T07:00:00.000Z' });
            expect(past.plan.steps).toEqual([]);
            expect(await app.invoke('promote-track-to-single', { releaseId: ep, songId: b, releaseOn: null })).toMatchObject({ ok: true });
        });

        it('creates an unscheduled single when the parent has no date', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.release(await studio.promote(ep, song));
            expect([single.releaseOn, single.plan.scheduled, single.plan.steps.length]).toEqual([null, false, 29]);
        });

        it('refuses a single parent, a song off the release, a song already a single and a date not before the parent', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const outsider = await studio.createSong('Break Me');
            const promote = (releaseId: string, songId: string, releaseOn: string | null = null) =>
                app.invoke('promote-track-to-single', { releaseId, songId, releaseOn });
            expect(await promote(ep, outsider)).toEqual(failure('track.not_on_release', { song: 'Break Me' }));
            expect(await promote(ep, song, '2027-09-17')).toEqual(
                failure('release.single_not_before_parent', { single: 'She Needs Help', parent: 'Untitled EP', day: '2027-09-17' }),
            );
            const single = await studio.promote(ep, song);
            expect(await promote(ep, song)).toEqual(failure('release.song_already_single', { song: 'She Needs Help' }));
            expect(await promote(single, song)).toEqual(failure('release.parent_not_ep_or_album', { parent: 'She Needs Help' }));
            expect(rows.count('releases')).toBe(2);
        });
    });

    describe('attach-single and detach-single', () => {
        it('K11 attaches a back-catalogue single whose song is on the parent', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['Sick Of Me']);
            const single = await studio.createRelease('Sick Of Me', 'single', '2023-05-12');
            await studio.addTrack(single, song);
            const attached = await studio.attach(single, ep);
            expect(attached.parent?.id).toBe(ep);
            expect((await studio.release(ep)).singles.map((summary) => summary.id)).toEqual([single]);
        });

        it('K11 moves a single to another parent', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const album = await studio.createRelease('Darkest Memories', 'album', '2028-03-03');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            await studio.addTrack(album, song);
            const single = await studio.promote(ep, song);
            expect((await studio.attach(single, album)).parent?.id).toBe(album);
            expect((await studio.release(ep)).singles).toEqual([]);
        });

        it('K11 refuses what cannot be a single of that parent', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = '', other = ''] = await studio.addSongs(ep, ['She Needs Help', 'Break Me']);
            const attach = (id: string, parentId: string) => app.invoke('attach-single', { id, parentId });
            const empty = await studio.createRelease('Empty', 'single', '2027-01-15');
            const late = await studio.createRelease('Break Me', 'single', '2027-09-24');
            await studio.addTrack(late, other);
            const stranger = await studio.createRelease('Stranger', 'single', '2027-01-15');
            await studio.addTrack(stranger, await studio.createSong('Stranger'));
            const twin = await studio.createRelease('She Needs Help (radio)', 'single', '2027-02-12');
            await studio.addTrack(twin, song);
            await studio.promote(ep, song);
            const live = await studio.createRelease('Live EP', 'ep');
            expect(await attach(live, ep)).toEqual(failure('release.only_singles_have_parents'));
            expect(await attach(empty, late)).toEqual(failure('release.parent_not_ep_or_album', { parent: 'Break Me' }));
            expect(await attach(empty, ep)).toEqual(failure('release.single_has_no_tracks', { single: 'Empty' }));
            expect(await attach(stranger, ep)).toEqual(failure('track.not_on_release', { song: 'Stranger' }));
            expect(await attach(twin, ep)).toEqual(failure('release.song_already_single', { song: 'She Needs Help' }));
            expect(await attach(late, ep)).toEqual(
                failure('release.single_not_before_parent', { single: 'Break Me', parent: 'Untitled EP', day: '2027-09-17' }),
            );
        });

        it('K10 detaches a single, which keeps its date, plan and track', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const single = await studio.promote(ep, song);
            const detached = await app.data('detach-single', { id: single });
            expect([detached.parent, detached.releaseOn, detached.tracks.length, detached.plan.steps.length]).toEqual([
                null,
                '2027-07-30',
                1,
                29,
            ]);
            expect((await app.data('detach-single', { id: single })).parent).toBeNull();
        });
    });

    describe('choose-cover', () => {
        it('R7 sets an artwork image linked to the release as the cover, and clears it', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const path = app.dir.join('Artwork Untitled EP.png');
            writeFileSync(path, 'png');
            const link = rows.link({ kind: 'artwork', target: { type: 'release', id: ep }, path });
            const chosen = await app.data('choose-cover', { releaseId: ep, linkId: link });
            expect(chosen.coverLinkId).toBe(link);
            expect((await app.data('list-releases', {})).releases[0]?.coverLinkId).toBe(link);
            const cleared = await app.data('choose-cover', { releaseId: ep, linkId: null });
            expect(cleared.coverLinkId).toBeNull();
        });

        it('hides a cover that is missing on disk', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const link = rows.link({ kind: 'artwork', target: { type: 'release', id: ep }, path: app.dir.join('gone.png') });
            expect((await app.data('choose-cover', { releaseId: ep, linkId: link })).coverLinkId).toBeNull();
        });

        it('refuses a non-image, a link of something else and an unknown link', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const song = await studio.createSong();
            const psd = rows.link({ kind: 'artwork', target: { type: 'release', id: ep }, path: '/Nextcloud/Injust/cover.psd' });
            const songImage = rows.link({ kind: 'artwork', target: { type: 'song', id: song }, path: '/Nextcloud/Injust/cover.png' });
            const choose = (linkId: string) => app.invoke('choose-cover', { releaseId: ep, linkId });
            expect(await choose(psd)).toEqual(failure('release.cover_not_image'));
            expect(await choose(songImage)).toEqual(failure('release.cover_not_linked'));
            expect(await choose(UNKNOWN_ID)).toEqual(failure('shared.not_found.file', { id: UNKNOWN_ID }));
        });
    });

    describe('acknowledge-release-day', () => {
        it('R8 records the celebration of a release that is out, once', async () => {
            const id = await studio.createRelease('Light In My Darkness', 'single', '2026-10-08');
            const acknowledged = await app.data('acknowledge-release-day', { id });
            expect(acknowledged.celebratedAt).toBe('2026-10-08T07:00:00.000Z');
            app.clock.advance(60_000);
            expect((await app.data('acknowledge-release-day', { id })).celebratedAt).toBe('2026-10-08T07:00:00.000Z');
        });

        it('refuses a release that is not out', async () => {
            const id = await studio.createRelease('Untitled EP', 'ep', '2026-10-09');
            expect(await app.invoke('acknowledge-release-day', { id })).toEqual(failure('release.not_out', { title: 'Untitled EP' }));
        });
    });

    describe('songs shared across releases', () => {
        it('S6 deleting a song removes it from the parent and its single, which then shows W4', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [song = '', other = ''] = await studio.addSongs(ep, ['She Needs Help', 'Break Me']);
            const single = await studio.promote(ep, song);
            expect(await app.invoke('delete-song', { id: song })).toEqual({ ok: true, data: null });
            const parent = await studio.release(ep);
            expect(parent.tracks.map((track) => [track.position, track.song.id])).toEqual([[1, other]]);
            const orphan = await studio.release(single);
            expect([orphan.parent?.id, orphan.tracks]).toEqual([ep, []]);
            expect(orphan.warnings.map((warning) => warning.code)).toContain('no_tracks');
        });

        it('S5 refuses to shelve a song on an upcoming release created through the catalogue', async () => {
            const song = await studio.createSong('She Needs Help');
            const ep = await studio.createRelease('Untitled EP', 'ep');
            await studio.addTrack(ep, song);
            expect(await app.invoke('shelve-song', { id: song })).toEqual(failure('song.on_upcoming_release', { release: 'Untitled EP' }));
        });
    });
});
