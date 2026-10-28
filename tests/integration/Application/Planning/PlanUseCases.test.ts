import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AgendaItemView, PlanStepView, ReleaseDetailView } from '../../../../src/contract/views';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const UNKNOWN_ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

const failure = (type: string, params: Record<string, string | number> = {}) => ({ ok: false, error: { type, params, violations: [] } });

const invalid = (path: string, key: string) => ({ ok: false, error: { type: 'validation', params: {}, violations: [{ path, key }] } });

const label = (item: AgendaItemView): string =>
    item.kind === 'step'
        ? `${item.release.title} › ${item.templateKey ?? item.title ?? ''} ${item.deadline}`
        : item.kind === 'stage'
          ? `${item.song.title} › ${item.stage} for ${item.release.title} ${item.deadline}`
          : `post ${item.post.kind ?? '-'} ${item.post.day}`;

const custom = (release: ReleaseDetailView, title: string): PlanStepView => {
    const step = release.plan.steps.find((candidate) => candidate.title === title);
    if (step === undefined) {
        throw new Error(`No step ${title}`);
    }
    return step;
};

const keyed = (release: ReleaseDetailView, key: string): PlanStepView => {
    const step = release.plan.steps.find((candidate) => candidate.templateKey === key);
    if (step === undefined) {
        throw new Error(`No step ${key}`);
    }
    return step;
};

describe('Plan use cases', () => {
    let app: TestKernel;
    let studio: Studio;

    beforeEach(() => {
        app = TestKernel.boot();
        studio = new Studio(app);
    });

    afterEach(() => {
        app.close();
    });

    describe('show-next', () => {
        it('shows nothing at first, with today, the end of this week and next week, and the horizon', async () => {
            expect(await app.data('show-next', {})).toEqual({
                today: '2026-10-08',
                weekEnd: '2026-10-09',
                nextWeekEnd: '2026-10-16',
                horizon: '2026-12-03',
                nextRelease: null,
                celebration: null,
                overdue: [],
                thisWeek: [],
                nextWeek: [],
                later: [],
                beyondCount: 0,
                unscheduled: [],
                videosToday: 0,
                focusSongs: [],
            });
        });

        it('lists releases without a date, whose unpinned steps have no deadline', async () => {
            const album = await studio.createRelease('Someday', 'album');
            const next = await app.data('show-next', {});
            expect(next.unscheduled.map((release) => [release.id, release.daysToGo, release.planCounts])).toEqual([
                [album, null, { total: 38, closed: 0, overdue: 0, nextDeadline: null }],
            ]);
            expect([next.overdue, next.thisWeek, next.nextWeek, next.later, next.beyondCount]).toEqual([[], [], [], [], 0]);
        });

        it('buckets the demo story of Thursday 1 July 2027, songs and steps together', async () => {
            app.clock.set('2027-07-01T09:00:00+02:00');
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const songs = await studio.addSongs(ep, ['Life’s So Fucked Up', 'She Needs Help', 'Never Good Enough', 'Song 4', 'Song 5']);
            const [lsfu = '', help = '', never = '', four = '', five = ''] = songs;
            const single = await studio.promote(ep, lsfu);
            await app.data('complete-song-stages', { songId: lsfu });
            for (const [song, done, current] of [
                [help, ['ideation', 'composition', 'arrangement'], 'mixing'],
                [never, ['ideation', 'composition'], 'vocal_tracking'],
                [four, ['ideation'], 'guitar_tracking'],
                [five, ['vocal_melody'], 'lyrics'],
            ] as const) {
                for (const key of done) {
                    await studio.setStage(song, key, 'done');
                }
                await studio.setStage(song, current, 'in_progress');
            }
            for (const key of ['instrumental_bounced', 'visual_brief', 'artwork_ready', 'metadata_ready', 'distribution_submitted']) {
                await studio.setStep(single, key, 'done');
            }
            await studio.setStep(ep, 'visual_brief', 'done');

            const next = await app.data('show-next', {});
            const single_ = 'Life’s So Fucked Up';
            expect([next.today, next.weekEnd, next.nextWeekEnd, next.horizon]).toEqual([
                '2027-07-01',
                '2027-07-02',
                '2027-07-09',
                '2027-08-26',
            ]);
            expect(next.overdue.map(label)).toEqual([
                `${single_} › sacem_declared 2027-06-18`,
                `${single_} › shot_list_ready 2027-06-18`,
                `${single_} › photo_shoot 2027-06-25`,
                `${single_} › video_shoot 2027-06-25`,
                'Untitled EP › photo_shoot 2027-06-25',
            ]);
            expect(next.overdue.every((item) => item.kind !== 'post' && item.overdue)).toBe(true);
            expect(next.thisWeek.map(label)).toEqual([
                `${single_} › press_kit_updated 2027-07-02`,
                `${single_} › spotify_pitch 2027-07-02`,
                `${single_} › media_outreach 2027-07-02`,
            ]);
            expect(next.nextWeek.map(label)).toEqual([
                `${single_} › curators_contacted 2027-07-09`,
                `${single_} › presave_live 2027-07-09`,
                `${single_} › teasers_ready 2027-07-09`,
                `${single_} › cover_reveal 2027-07-09`,
                'She Needs Help › mixing for Untitled EP 2027-07-09',
                'Never Good Enough › mixing for Untitled EP 2027-07-09',
                'Song 4 › mixing for Untitled EP 2027-07-09',
                'Song 5 › mixing for Untitled EP 2027-07-09',
                'Untitled EP › mix_approved 2027-07-09',
                'Untitled EP › instrumental_bounced 2027-07-09',
            ]);
            expect(next.later.map(label)).toEqual([
                `${single_} › snippet_posted 2027-07-23`,
                `${single_} › canvas_uploaded 2027-07-23`,
                `${single_} › spotify_clips_added 2027-07-23`,
                'She Needs Help › mastering for Untitled EP 2027-07-23',
                'Never Good Enough › mastering for Untitled EP 2027-07-23',
                'Song 4 › mastering for Untitled EP 2027-07-23',
                'Song 5 › mastering for Untitled EP 2027-07-23',
                'Untitled EP › master_delivered 2027-07-23',
                'Untitled EP › sacem_declared 2027-07-23',
                `${single_} › countdown_posted 2027-07-27`,
                `${single_} › release_week_ready 2027-07-28`,
                `${single_} › profiles_updated 2027-07-30`,
                `${single_} › release_day_posts 2027-07-30`,
                `${single_} › official_sound_live 2027-07-30`,
                'Untitled EP › artwork_ready 2027-07-30',
                'Untitled EP › lead_single_out 2027-07-30',
                `${single_} › lyrics_synced 2027-07-31`,
                `${single_} › replies_48h 2027-08-01`,
                `${single_} › youtube_checked 2027-08-02`,
                'Untitled EP › metadata_ready 2027-08-04',
                `${single_} › video_posted 2027-08-06`,
                `${single_} › second_wave 2027-08-06`,
                'Untitled EP › distribution_submitted 2027-08-06',
                'Untitled EP › shot_list_ready 2027-08-06',
                `${single_} › post_release_shoot 2027-08-13`,
                'Untitled EP › press_kit_updated 2027-08-13',
                'Untitled EP › video_shoot 2027-08-13',
                `${single_} › second_batch_edited 2027-08-20`,
                'Untitled EP › spotify_pitch 2027-08-20',
                'Untitled EP › media_outreach 2027-08-20',
                'Untitled EP › presave_live 2027-08-20',
                'Untitled EP › cover_reveal 2027-08-20',
            ]);
            expect(next.beyondCount).toBe(22);

            const helpStage = await studio.stage(help, 'mixing');
            expect(next.nextWeek[4]).toEqual({
                kind: 'stage',
                id: helpStage.id,
                song: { id: help, title: 'She Needs Help' },
                stage: 'mixing',
                stageStatus: 'in_progress',
                release: { id: ep, title: 'Untitled EP', type: 'ep', tone: 'berry', releaseOn: '2027-09-17', out: false },
                deadline: '2027-07-09',
                overdue: false,
            });
            const gate = next.nextWeek[8];
            expect(gate).toMatchObject({
                kind: 'step',
                templateKey: 'mix_approved',
                title: null,
                phase: 'production',
                status: 'todo',
                overdue: false,
                gate: {
                    kind: 'stage',
                    stage: 'mixing',
                    satisfied: false,
                    songs: [
                        { id: lsfu, title: 'Life’s So Fucked Up', status: 'done' },
                        { id: help, title: 'She Needs Help', status: 'in_progress' },
                        { id: never, title: 'Never Good Enough', status: 'todo' },
                        { id: four, title: 'Song 4', status: 'todo' },
                        { id: five, title: 'Song 5', status: 'todo' },
                    ],
                },
            });
            expect(next.later[15]).toMatchObject({
                templateKey: 'lead_single_out',
                gate: { kind: 'single', rank: 1, satisfied: false, single: { id: single, releaseOn: '2027-07-30', out: false } },
            });

            expect(next.nextRelease).toMatchObject({
                id: single,
                daysToGo: 29,
                parent: { id: ep },
                planCounts: { total: 35, closed: 7, overdue: 4, nextDeadline: '2027-07-02' },
            });
            expect([next.celebration, next.unscheduled]).toEqual([null, []]);
            expect(next.focusSongs.map((song) => song.id)).toEqual([help, never, four, five]);
            expect(next.focusSongs[0]?.neededBy).toEqual({
                stage: 'mixing',
                day: '2027-07-09',
                release: { id: ep, title: 'Untitled EP', type: 'ep', tone: 'berry', releaseOn: '2027-09-17', out: false },
                overdue: false,
            });
        });

        it('lists the pinned steps of an unscheduled release, late ones included', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            await app.data('pin-plan-step', { stepId: (await studio.planStep(ep, 'photo_shoot')).id, on: '2026-10-07' });
            await app.data('pin-plan-step', { stepId: (await studio.planStep(ep, 'visual_brief')).id, on: '2026-10-20' });
            const next = await app.data('show-next', {});
            expect(next.overdue.map(label)).toEqual(['Untitled EP › photo_shoot 2026-10-07']);
            expect(next.overdue[0]).toMatchObject({ overdue: true, release: { releaseOn: null } });
            expect(next.later.map(label)).toEqual(['Untitled EP › visual_brief 2026-10-20']);
            expect(next.unscheduled.map((release) => [release.id, release.planCounts.overdue])).toEqual([[ep, 1]]);
        });

        it('follows the songs: a stage leaves once closed, and the gate completes itself when every song is mixed', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2026-12-18');
            const [a = '', b = ''] = await studio.addSongs(ep, ['She Needs Help', 'Song 4']);
            const before = await app.data('show-next', {});
            expect(before.thisWeek.map(label)).toEqual([
                'She Needs Help › mixing for Untitled EP 2026-10-09',
                'Song 4 › mixing for Untitled EP 2026-10-09',
                'Untitled EP › mix_approved 2026-10-09',
                'Untitled EP › instrumental_bounced 2026-10-09',
            ]);
            expect(before.focusSongs.map((song) => song.id)).toEqual([a, b]);
            await studio.setStage(a, 'mixing', 'done');
            expect((await app.data('show-next', {})).thisWeek.map(label)).toEqual([
                'Song 4 › mixing for Untitled EP 2026-10-09',
                'Untitled EP › mix_approved 2026-10-09',
                'Untitled EP › instrumental_bounced 2026-10-09',
            ]);
            await studio.setStage(b, 'mixing', 'skipped');
            const after = await app.data('show-next', {});
            expect(after.thisWeek.map(label)).toEqual(['Untitled EP › instrumental_bounced 2026-10-09']);
            expect(after.focusSongs.map((song) => [song.id, song.neededBy?.stage, song.neededBy?.day])).toEqual([
                [a, 'mastering', '2026-10-23'],
                [b, 'mastering', '2026-10-23'],
            ]);
            expect(keyed(await studio.release(ep), 'mix_approved').status).toBe('done');
        });

        it('makes song stages late when they are still open after their needed-by day', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2026-12-04');
            const [song = ''] = await studio.addSongs(ep, ['She Needs Help']);
            const next = await app.data('show-next', {});
            expect(next.overdue.filter((item) => item.kind === 'stage').map(label)).toEqual([
                'She Needs Help › mixing for Untitled EP 2026-09-25',
            ]);
            expect(next.overdue.find((item) => item.kind === 'stage')?.overdue).toBe(true);
            expect(next.thisWeek.map(label)).toEqual([
                'She Needs Help › mastering for Untitled EP 2026-10-09',
                'Untitled EP › master_delivered 2026-10-09',
                'Untitled EP › sacem_declared 2026-10-09',
            ]);
            expect(next.focusSongs[0]?.neededBy).toMatchObject({ stage: 'mixing', day: '2026-09-25', overdue: true });
            expect((await studio.song(song)).neededBy).toMatchObject({ stage: 'mixing', overdue: true });
        });

        it('announces release day once, for the earliest release that is out and not yet celebrated', async () => {
            const first = await studio.createRelease('Sick Of Me', 'single', '2026-10-08');
            expect((await app.data('show-next', {})).celebration).toEqual({
                id: first,
                title: 'Sick Of Me',
                type: 'single',
                tone: 'berry',
                releaseOn: '2026-10-08',
                out: true,
            });
            app.clock.set('2026-10-09T10:00:00+02:00');
            const second = await studio.createRelease('Light In My Darkness', 'single', '2026-10-09');
            await studio.createRelease('Darkest Memories', 'single', '2023-03-10');
            expect((await app.data('show-next', {})).celebration?.id).toBe(first);
            await app.data('acknowledge-release-day', { id: first });
            expect((await app.data('show-next', {})).celebration?.id).toBe(second);
            await app.data('acknowledge-release-day', { id: second });
            const quiet = await app.data('show-next', {});
            expect([quiet.celebration, quiet.nextRelease]).toEqual([null, null]);
            await app.data('reschedule-release', { id: second, releaseOn: '2026-10-16', shiftSingles: false });
            const moved = await app.data('show-next', {});
            expect([moved.celebration, moved.nextRelease?.id]).toEqual([null, second]);
            app.clock.set('2026-10-16T08:00:00+02:00');
            expect((await app.data('show-next', {})).celebration?.id).toBe(second);
        });

        it('reads today in the computer’s time zone', async () => {
            const late = TestKernel.boot({ now: '2026-10-08T23:30:00Z', zone: 'Europe/Paris' });
            const early = TestKernel.boot({ now: '2026-10-08T23:30:00Z', zone: 'America/Los_Angeles' });
            try {
                for (const kernel of [late, early]) {
                    const ep = await new Studio(kernel).createRelease('Untitled EP', 'ep');
                    const photo = await new Studio(kernel).planStep(ep, 'photo_shoot');
                    await kernel.data('pin-plan-step', { stepId: photo.id, on: '2026-10-08' });
                }
                const paris = await late.data('show-next', {});
                const losAngeles = await early.data('show-next', {});
                expect([paris.today, paris.overdue.map(label), paris.thisWeek]).toEqual([
                    '2026-10-09',
                    ['Untitled EP › photo_shoot 2026-10-08'],
                    [],
                ]);
                expect([losAngeles.today, losAngeles.overdue, losAngeles.thisWeek.map(label)]).toEqual([
                    '2026-10-08',
                    [],
                    ['Untitled EP › photo_shoot 2026-10-08'],
                ]);
            } finally {
                late.close();
                early.close();
            }
        });

        it('turns the week over at local midnight, after the daylight saving change', async () => {
            app.clock.set('2026-10-30T22:30:00Z');
            expect(await app.data('show-next', {})).toMatchObject({
                today: '2026-10-30',
                weekEnd: '2026-10-30',
                nextWeekEnd: '2026-11-06',
            });
            app.clock.set('2026-10-30T23:30:00Z');
            expect(await app.data('show-next', {})).toMatchObject({
                today: '2026-10-31',
                weekEnd: '2026-11-06',
                nextWeekEnd: '2026-11-13',
            });
            app.clock.set('2026-12-31T23:30:00Z');
            expect(await app.data('show-next', {})).toMatchObject({ today: '2027-01-01', weekEnd: '2027-01-01', horizon: '2027-02-26' });
        });
    });

    describe('set-step-status', () => {
        it('marks a step done, in progress, skipped and back to do', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const pitch = await studio.planStep(ep, 'spotify_pitch');
            for (const status of ['in_progress', 'done', 'skipped', 'todo'] as const) {
                const release = await app.data('set-step-status', { stepId: pitch.id, status });
                expect(keyed(release, 'spotify_pitch').status).toBe(status);
            }
            await studio.setStep(ep, 'spotify_pitch', 'done');
            expect((await studio.release(ep)).planCounts.closed).toBe(1);
        });

        it('records when a step was closed, and the template day of a moved step', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const pitch = await studio.planStep(ep, 'spotify_pitch');
            expect([pitch.completedAt, pitch.templateOffsetDays]).toEqual([null, -28]);
            const done = keyed(await app.data('set-step-status', { stepId: pitch.id, status: 'done' }), 'spotify_pitch');
            expect(done.completedAt).toBe('2026-10-08T07:00:00.000Z');
            const moved = keyed(await app.data('move-plan-step', { stepId: pitch.id, deadline: '2027-08-13' }), 'spotify_pitch');
            expect([moved.offsetDays, moved.templateOffsetDays, moved.moved]).toEqual([-35, -28, true]);
            const reopened = keyed(await app.data('set-step-status', { stepId: pitch.id, status: 'todo' }), 'spotify_pitch');
            expect(reopened.completedAt).toBeNull();
        });

        it('X2 refuses to complete or start a gated step by hand, and lets it be skipped or reopened', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const mix = await studio.planStep(ep, 'mix_approved');
            expect(await app.invoke('set-step-status', { stepId: mix.id, status: 'done' })).toEqual(failure('step.gated_automatic'));
            expect(await app.invoke('set-step-status', { stepId: mix.id, status: 'in_progress' })).toEqual(failure('step.gated_automatic'));
            expect(keyed(await app.data('set-step-status', { stepId: mix.id, status: 'skipped' }), 'mix_approved').status).toBe('skipped');
            expect(keyed(await app.data('set-step-status', { stepId: mix.id, status: 'todo' }), 'mix_approved').status).toBe('todo');
        });

        it('closes the distribution warnings and records the upload (W11, W12, P13)', async () => {
            const single = await studio.createRelease('Sick Of Me', 'single', '2026-10-13');
            const codes = (release: ReleaseDetailView) => release.warnings.map((warning) => warning.code);
            const before = await studio.release(single);
            expect(codes(before)).toEqual(expect.arrayContaining(['pitch_window_closed', 'upload_too_late']));
            expect(before.deliveredToDistributor).toBe(false);
            const uploaded = await studio.setStep(single, 'distribution_submitted', 'done');
            expect([codes(uploaded).includes('upload_too_late'), uploaded.deliveredToDistributor]).toEqual([false, true]);
            const pitched = await studio.setStep(single, 'spotify_pitch', 'skipped');
            expect(codes(pitched)).not.toContain('pitch_window_closed');
            const reopened = await studio.setStep(single, 'distribution_submitted', 'in_progress');
            expect([codes(reopened).includes('upload_too_late'), reopened.deliveredToDistributor]).toEqual([true, false]);
        });

        it('refuses an unknown step and an unknown status', async () => {
            expect(await app.invoke('set-step-status', { stepId: UNKNOWN_ID, status: 'done' })).toEqual(
                failure('shared.not_found.step', { id: UNKNOWN_ID }),
            );
            expect(await app.invoke('set-step-status', { stepId: UNKNOWN_ID, status: 'finished' })).toEqual(
                invalid('status', 'invalid_choice'),
            );
        });
    });

    describe('add-plan-step', () => {
        it('restores a deleted custom step in one command, with its pin, notes and status (Undo)', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const release = await app.data('add-plan-step', {
                releaseId: ep,
                title: 'Vinyl test pressing',
                phase: 'production',
                offsetDays: -90,
                deadline: null,
                pinnedOn: '2027-06-25',
                notes: 'Ask for two copies.',
                status: 'done',
            });
            expect(custom(release, 'Vinyl test pressing')).toMatchObject({
                offsetDays: -90,
                pinnedOn: '2027-06-25',
                deadline: '2027-06-25',
                notes: 'Ask for two copies.',
                status: 'done',
            });
            expect(
                await app.invoke('add-plan-step', {
                    releaseId: ep,
                    title: 'Bad',
                    phase: 'production',
                    offsetDays: -90,
                    deadline: null,
                    status: 'finished',
                }),
            ).toMatchObject({ ok: false, error: { type: 'validation', violations: [{ path: 'status' }] } });
            expect((await studio.release(ep)).plan.steps).toHaveLength(38);
        });

        it('P10 adds a custom step at an offset from D', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const release = await app.data('add-plan-step', {
                releaseId: ep,
                title: '  Vinyl test pressing ',
                phase: 'production',
                offsetDays: -90,
                deadline: null,
            });
            expect(release.plan.steps).toHaveLength(38);
            expect(custom(release, 'Vinyl test pressing')).toEqual({
                id: expect.any(String) as string,
                templateKey: null,
                title: 'Vinyl test pressing',
                notes: null,
                phase: 'production',
                offsetDays: -90,
                deadline: '2027-06-19',
                pinnedOn: null,
                templateOffsetDays: null,
                moved: false,
                status: 'todo',
                completedAt: null,
                overdue: false,
                dueSoon: false,
                deletable: true,
                gate: null,
                files: [],
                shoot: null,
                video: null,
                videoMissing: null,
                review: false,
                clips: null,
            });
            expect(release.plan.steps.findIndex((step) => step.title === 'Vinyl test pressing')).toBe(
                release.plan.steps.findIndex((step) => step.templateKey === 'photo_shoot') - 1,
            );
        });

        it('P10 turns a deadline into an offset, which needs D', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const added = await app.data('add-plan-step', {
                releaseId: ep,
                title: 'Listening party',
                phase: 'release',
                offsetDays: null,
                deadline: '2027-09-10',
            });
            expect(custom(added, 'Listening party')).toMatchObject({
                offsetDays: -7,
                deadline: '2027-09-10',
                moved: false,
                pinnedOn: null,
            });
            const someday = await studio.createRelease('Someday', 'album');
            expect(
                await app.invoke('add-plan-step', {
                    releaseId: someday,
                    title: 'Listening party',
                    phase: 'release',
                    offsetDays: null,
                    deadline: '2027-09-10',
                }),
            ).toEqual(failure('step.needs_release_date'));
            const unscheduled = await app.data('add-plan-step', {
                releaseId: someday,
                title: 'Listening party',
                phase: 'release',
                offsetDays: 0,
                deadline: null,
            });
            expect(custom(unscheduled, 'Listening party')).toMatchObject({ offsetDays: 0, deadline: null });
        });

        it('refuses a missing or double timing, an offset out of range, an empty title and an unknown release', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const base = { releaseId: ep, title: 'Listening party', phase: 'release' };
            expect(await app.invoke('add-plan-step', { ...base, offsetDays: null, deadline: null })).toEqual(
                invalid('deadline', 'required'),
            );
            expect(await app.invoke('add-plan-step', { ...base, offsetDays: -7, deadline: '2027-09-10' })).toEqual(
                invalid('deadline', 'required'),
            );
            expect(await app.invoke('add-plan-step', { ...base, offsetDays: -731, deadline: null })).toEqual(
                failure('step.offset_out_of_range', { min: -730, max: 365 }),
            );
            expect(await app.invoke('add-plan-step', { ...base, offsetDays: null, deadline: '2028-09-17' })).toEqual(
                failure('step.offset_out_of_range', { min: -730, max: 365 }),
            );
            expect(await app.invoke('add-plan-step', { ...base, offsetDays: 1.5, deadline: null })).toEqual(
                invalid('offsetDays', 'invalid_number'),
            );
            expect(await app.invoke('add-plan-step', { ...base, title: '   ', offsetDays: 0, deadline: null })).toEqual(
                invalid('title', 'required'),
            );
            expect(await app.invoke('add-plan-step', { ...base, phase: 'party', offsetDays: 0, deadline: null })).toEqual(
                invalid('phase', 'invalid_choice'),
            );
            expect(await app.invoke('add-plan-step', { ...base, releaseId: UNKNOWN_ID, offsetDays: 0, deadline: null })).toEqual(
                failure('shared.not_found.release', { id: UNKNOWN_ID }),
            );
        });
    });

    describe('edit-plan-step', () => {
        it('P11 overrides a template title and notes, and clearing the title restores the template one', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const artwork = await studio.planStep(ep, 'artwork_ready');
            const edited = await app.data('edit-plan-step', {
                stepId: artwork.id,
                title: 'Cover painted',
                notes: 'Ask for the layered file.',
            });
            expect(keyed(edited, 'artwork_ready')).toMatchObject({ title: 'Cover painted', notes: 'Ask for the layered file.' });
            const cleared = await app.data('edit-plan-step', { stepId: artwork.id, title: '', notes: null });
            expect(keyed(cleared, 'artwork_ready')).toMatchObject({ title: null, notes: null });
        });

        it('P10 keeps a custom step titled', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const added = await app.data('add-plan-step', {
                releaseId: ep,
                title: 'Vinyl test pressing',
                phase: 'production',
                offsetDays: -90,
                deadline: null,
            });
            const step = custom(added, 'Vinyl test pressing');
            expect(await app.invoke('edit-plan-step', { stepId: step.id, title: '  ', notes: null })).toEqual(failure('step.empty_title'));
            expect(await app.invoke('edit-plan-step', { stepId: step.id, title: null, notes: null })).toEqual(failure('step.empty_title'));
            expect(
                custom(await app.data('edit-plan-step', { stepId: step.id, title: 'Vinyl proofs', notes: null }), 'Vinyl proofs').id,
            ).toBe(step.id);
        });
    });

    describe('move-plan-step and pin-plan-step', () => {
        it('P4 moves a step to a day, which marks it moved and keeps it there relative to D', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const photo = await studio.planStep(ep, 'photo_shoot');
            const moved = await app.data('move-plan-step', { stepId: photo.id, deadline: '2027-06-20' });
            expect(keyed(moved, 'photo_shoot')).toMatchObject({ offsetDays: -89, deadline: '2027-06-20', moved: true, pinnedOn: null });
            const later = await app.data('reschedule-release', { id: ep, releaseOn: '2027-09-24', shiftSingles: false });
            expect(keyed(later, 'photo_shoot')).toMatchObject({ offsetDays: -89, deadline: '2027-06-27' });
            expect(await app.invoke('move-plan-step', { stepId: photo.id, deadline: '2025-01-01' })).toEqual(
                failure('step.offset_out_of_range', { min: -730, max: 365 }),
            );
        });

        it('P4 needs D to move a step', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const photo = await studio.planStep(ep, 'photo_shoot');
            expect(await app.invoke('move-plan-step', { stepId: photo.id, deadline: '2027-06-20' })).toEqual(
                failure('step.needs_release_date'),
            );
            expect(await app.invoke('move-plan-step', { stepId: photo.id, deadline: '2027-02-30' })).toEqual(
                failure('shared.invalid_day', { day: '2027-02-30' }),
            );
            expect(await app.invoke('move-plan-step', { stepId: photo.id, deadline: '30/06/2027' })).toEqual(
                invalid('deadline', 'invalid_date'),
            );
        });

        it('P4 pins a step with or without D; the pinned day does not move with D, and unpinning lets it move again from there', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep');
            const photo = await studio.planStep(ep, 'photo_shoot');
            const pinned = await app.data('pin-plan-step', { stepId: photo.id, on: '2027-06-20' });
            expect(pinned.plan.scheduled).toBe(false);
            expect(keyed(pinned, 'photo_shoot')).toMatchObject({ pinnedOn: '2027-06-20', deadline: '2027-06-20', moved: true });
            expect(keyed(pinned, 'visual_brief').deadline).toBeNull();
            const scheduled = await app.data('reschedule-release', { id: ep, releaseOn: '2027-09-17', shiftSingles: false });
            expect(keyed(scheduled, 'photo_shoot').deadline).toBe('2027-06-20');
            const unpinned = await app.data('pin-plan-step', { stepId: photo.id, on: null });
            expect(keyed(unpinned, 'photo_shoot')).toMatchObject({ pinnedOn: null, offsetDays: -89, deadline: '2027-06-20' });
            const moved = await app.data('reschedule-release', { id: ep, releaseOn: '2027-10-01', shiftSingles: false });
            expect(keyed(moved, 'photo_shoot').deadline).toBe('2027-07-04');
        });
    });

    describe('delete-plan-step', () => {
        it('P6 deletes a custom step and refuses a template step', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const added = await app.data('add-plan-step', {
                releaseId: ep,
                title: 'Vinyl test pressing',
                phase: 'production',
                offsetDays: -90,
                deadline: null,
            });
            const step = custom(added, 'Vinyl test pressing');
            expect((await app.data('delete-plan-step', { stepId: step.id })).plan.steps).toHaveLength(37);
            expect(await app.invoke('delete-plan-step', { stepId: step.id })).toEqual(failure('shared.not_found.step', { id: step.id }));
            const stats = await studio.planStep(ep, 'stats_reviewed');
            expect(await app.invoke('delete-plan-step', { stepId: stats.id })).toEqual(failure('step.template_not_deletable'));
        });
    });

    describe('restore-template-steps', () => {
        it('P7 gives a back-catalogue release its plan on demand, and adds nothing the second time', async () => {
            const old = await studio.createRelease('I’m not okay', 'ep', '2025-05-16');
            expect((await studio.release(old)).plan).toEqual({ scheduled: true, overdueCount: 0, steps: [], templateUpdate: null });
            const restored = await app.data('restore-template-steps', { releaseId: old });
            expect(restored.plan.steps).toHaveLength(37);
            expect(restored.plan.overdueCount).toBe(37);
            const again = await app.data('restore-template-steps', { releaseId: old });
            expect(again.plan.steps.map((step) => step.id)).toEqual(restored.plan.steps.map((step) => step.id));
        });
    });

    describe('catch-up-plan', () => {
        it('P12 closes every late step that is not gated, as done or skipped', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2026-11-13');
            await studio.addSongs(ep, ['She Needs Help']);
            expect((await studio.release(ep)).plan.overdueCount).toBe(11);
            const caught = await app.data('catch-up-plan', { releaseId: ep, status: 'done' });
            expect(caught.plan.overdueCount).toBe(3);
            expect(caught.plan.steps.filter((step) => step.overdue).map((step) => step.templateKey)).toEqual([
                'mix_approved',
                'master_delivered',
                'lead_single_out',
            ]);
            expect(keyed(caught, 'sacem_declared').status).toBe('done');
            expect(keyed(caught, 'press_kit_updated').status).toBe('todo');
            const single = await studio.createRelease('Sick Of Me', 'single', '2026-11-20');
            const skipped = await app.data('catch-up-plan', { releaseId: single, status: 'skipped' });
            expect(skipped.plan.steps.filter((step) => step.status === 'skipped').map((step) => step.templateKey)).toEqual([
                'instrumental_bounced',
                'visual_brief',
            ]);
            expect(skipped.plan.steps.filter((step) => step.overdue).map((step) => step.templateKey)).toEqual(['mix_approved']);
            expect(await app.invoke('catch-up-plan', { releaseId: ep, status: 'todo' })).toEqual(invalid('status', 'invalid_choice'));
        });
    });

    describe('rescheduling a release (P3)', () => {
        it('moves every unpinned step with D and keeps statuses, custom steps and pinned days', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            await studio.setStep(ep, 'visual_brief', 'done');
            await app.data('add-plan-step', {
                releaseId: ep,
                title: 'Vinyl test pressing',
                phase: 'production',
                offsetDays: -90,
                deadline: null,
            });
            await app.data('pin-plan-step', { stepId: (await studio.planStep(ep, 'photo_shoot')).id, on: '2027-06-20' });
            const moved = await app.data('reschedule-release', { id: ep, releaseOn: '2027-10-01', shiftSingles: false });
            expect(keyed(moved, 'visual_brief')).toMatchObject({ status: 'done', deadline: '2027-06-25' });
            expect(keyed(moved, 'photo_shoot').deadline).toBe('2027-06-20');
            expect(custom(moved, 'Vinyl test pressing').deadline).toBe('2027-07-03');
            const cleared = await app.data('reschedule-release', { id: ep, releaseOn: null, shiftSingles: false });
            expect(cleared.plan.scheduled).toBe(false);
            expect(cleared.plan.steps.filter((step) => step.deadline !== null).map((step) => step.templateKey)).toEqual(['photo_shoot']);
            expect(keyed(cleared, 'visual_brief').status).toBe('done');
        });
    });

    describe('needed-by in the song views (X3, X5)', () => {
        it('gives the lead single’s songs its earlier days, and the other tracks the EP’s', async () => {
            const ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
            const [lsfu = '', help = ''] = await studio.addSongs(ep, ['Life’s So Fucked Up', 'She Needs Help']);
            const single = await studio.promote(ep, lsfu);
            const song = await studio.song(lsfu);
            expect(song.neededBy).toMatchObject({ stage: 'mixing', day: '2027-06-04', release: { id: single }, overdue: false });
            expect(
                song.stages
                    .filter((stage) => stage.neededBy !== null)
                    .map((stage) => [stage.key, stage.neededBy?.day, stage.neededBy?.release.id]),
            ).toEqual([
                ['mixing', '2027-06-04', single],
                ['mastering', '2027-06-18', single],
            ]);
            const songs = await app.data('list-songs', {});
            expect(songs.songs.find((candidate) => candidate.id === help)?.neededBy).toMatchObject({
                stage: 'mixing',
                day: '2027-07-09',
                release: { id: ep },
            });
            const tracks = (await studio.release(ep)).tracks;
            expect(tracks.map((track) => track.song.neededBy?.day)).toEqual(['2027-06-04', '2027-07-09']);
            await studio.setStage(lsfu, 'mixing', 'done');
            expect((await studio.song(lsfu)).neededBy).toMatchObject({ stage: 'mastering', day: '2027-06-18' });
        });

        it('has no needed-by day without a dated gated step', async () => {
            const album = await studio.createRelease('Someday', 'album');
            const [song = ''] = await studio.addSongs(album, ['Song 6']);
            const view = await studio.song(song);
            expect([view.neededBy, view.stages.map((stage) => stage.neededBy)]).toEqual([null, view.stages.map(() => null)]);
        });
    });
});
