import { mkdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ReleaseDetailView } from '../../../../src/contract/views';
import { databaseAt, exportFixture } from '../../../support/ExportFixtures';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const V1 = exportFixture('v1.json');
const releaseId = (title: string): string => {
    const id = V1.tables['releases']?.find((row) => row['title'] === title)?.['id'];
    return typeof id === 'string' ? id : '';
};
const SINGLE = releaseId('Life’s So Fucked Up');
const EP = releaseId('Untitled EP');
const ALBUM = releaseId('The Long Dark');
const BACK = releaseId('Burn the Map');

const keys = (release: ReleaseDetailView): string[] => release.plan.templateUpdate?.steps.map((step) => step.templateKey) ?? [];
const step = (release: ReleaseDetailView, key: string) => release.plan.steps.find((candidate) => candidate.templateKey === key);

describe('new template steps on a plan made before them (P14, P7, H2, H3)', () => {
    let dir: TempDir;
    let app: TestKernel;
    let studio: Studio;

    beforeEach(() => {
        dir = createTempDir();
        const userData = dir.join('userData');
        mkdirSync(userData, { recursive: true });
        databaseAt(dir.join('userData', 'injust-releases.sqlite'), 'v1.json');
        app = TestKernel.boot({ userDataDir: userData, now: '2027-07-01T09:00:00+02:00' });
        studio = new Studio(app);
    });

    afterEach(() => {
        app.close();
        dir.dispose();
    });

    it('opens a version 1 database with every step kept and the custom steps after the template', async () => {
        const single = await studio.release(SINGLE);
        const stored = V1.tables['plan_steps']?.filter((row) => row['release_id'] === SINGLE) ?? [];
        expect(single.plan.steps.map((entry) => entry.id).sort()).toEqual(
            stored.map((row) => (typeof row['id'] === 'string' ? row['id'] : '')).sort(),
        );
        expect(single.plan.steps.find((entry) => entry.title === 'Pitch LSFU to Spotify')?.templateKey).toBe('spotify_pitch');
        expect(step(single, 'artwork_ready')?.pinnedOn).toBe('2027-06-14');
        expect(step(single, 'curators_contacted')?.status).toBe('skipped');
        expect(single.plan.steps.find((entry) => entry.title === 'Lyric video')?.notes).toBe('Shot on the roof.');
        expect(step(single, 'visual_brief')?.files.map((file) => file.name)).toEqual(['brief.md']);
    });

    it('lists the 10 new steps of an old single in deadline order, the past ones flagged, and 9 for the EP and the album', async () => {
        const single = await studio.release(SINGLE);
        expect(single.plan.templateUpdate?.steps).toEqual([
            { templateKey: 'shot_list_ready', phase: 'visuals', offsetDays: -42, deadline: '2027-06-18', past: true },
            { templateKey: 'photo_shoot', phase: 'visuals', offsetDays: -35, deadline: '2027-06-25', past: true },
            { templateKey: 'video_shoot', phase: 'visuals', offsetDays: -35, deadline: '2027-06-25', past: true },
            { templateKey: 'spotify_clips_added', phase: 'release', offsetDays: -7, deadline: '2027-07-23', past: false },
            { templateKey: 'release_week_ready', phase: 'release', offsetDays: -2, deadline: '2027-07-28', past: false },
            { templateKey: 'official_sound_live', phase: 'release', offsetDays: 0, deadline: '2027-07-30', past: false },
            { templateKey: 'lyrics_synced', phase: 'release', offsetDays: 1, deadline: '2027-07-31', past: false },
            { templateKey: 'post_release_shoot', phase: 'visuals', offsetDays: 14, deadline: '2027-08-13', past: false },
            { templateKey: 'second_batch_edited', phase: 'promotion', offsetDays: 21, deadline: '2027-08-20', past: false },
            { templateKey: 'promo_checkpoint', phase: 'review', offsetDays: 84, deadline: '2027-10-22', past: false },
        ]);
        expect(keys(await studio.release(EP))).toHaveLength(9);
        expect(keys(await studio.release(ALBUM))).toHaveLength(9);
        expect((await studio.release(BACK)).plan.templateUpdate).toBeNull();
    });

    it('adds the new steps once, the unticked ones skipped, and changes no step already there', async () => {
        const before = await studio.release(SINGLE);
        const restored = await app.data('restore-template-steps', {
            releaseId: SINGLE,
            skip: ['shot_list_ready', 'photo_shoot', 'video_shoot', 'stats_reviewed'],
        });
        expect(restored.plan.templateUpdate).toBeNull();
        expect(restored.plan.steps).toHaveLength(before.plan.steps.length + 10);
        for (const kept of before.plan.steps) {
            expect(restored.plan.steps.find((entry) => entry.id === kept.id)).toEqual(kept);
        }
        expect(['shot_list_ready', 'photo_shoot', 'video_shoot'].map((key) => step(restored, key)?.status)).toEqual([
            'skipped',
            'skipped',
            'skipped',
        ]);
        expect(step(restored, 'photo_shoot')?.completedAt).toBe('2027-07-01T07:00:00.000Z');
        expect(step(restored, 'spotify_clips_added')).toMatchObject({ status: 'todo', deadline: '2027-07-23', overdue: false });
        expect(restored.plan.overdueCount).toBe(before.plan.overdueCount);
        const again = await app.data('restore-template-steps', { releaseId: SINGLE, skip: [] });
        expect(again.plan.steps).toEqual(restored.plan.steps);
    });

    it('adds a ticked past shoot to do, so it is late, and accepts the plain request of the menu', async () => {
        const restored = await app.data('restore-template-steps', { releaseId: SINGLE, skip: ['shot_list_ready', 'photo_shoot'] });
        expect(step(restored, 'video_shoot')).toMatchObject({ status: 'todo', overdue: true });
        const ep = await app.data('restore-template-steps', { releaseId: EP });
        expect(ep.plan.templateUpdate).toBeNull();
        expect(await app.invoke('restore-template-steps', { releaseId: EP, skip: ['not_a_step'] })).toMatchObject({
            ok: false,
            error: { type: 'validation' },
        });
    });

    it('notes the shoots of the family on open shoot rows and the songs still to film on the EP video shoot', async () => {
        await app.data('restore-template-steps', { releaseId: SINGLE, skip: [] });
        const ep = await app.data('restore-template-steps', { releaseId: EP, skip: [] });
        expect(
            step(ep, 'photo_shoot')?.shoot?.sharedWith.map((shared) => [shared.release.title, shared.templateKey, shared.daysApart]),
        ).toEqual([
            ['Life’s So Fucked Up', 'photo_shoot', 0],
            ['Life’s So Fucked Up', 'video_shoot', 0],
        ]);
        expect(step(ep, 'video_shoot')?.shoot?.toFilm?.map((song) => song.title)).toEqual([
            'She Needs Help',
            'Never Good Enough',
            'Life’s So Fucked Up',
        ]);
        expect(step(ep, 'spotify_pitch')?.shoot).toBeNull();

        await studio.setStep(SINGLE, 'video_shoot', 'done');
        const after = await studio.release(EP);
        expect(
            step(after, 'photo_shoot')?.shoot?.sharedWith.map((shared) => [shared.templateKey, shared.done, shared.completedAt]),
        ).toEqual([
            ['photo_shoot', false, null],
            ['video_shoot', true, '2027-07-01T07:00:00.000Z'],
        ]);
        expect(step(after, 'video_shoot')?.shoot?.toFilm?.map((song) => song.title)).toEqual(['She Needs Help', 'Never Good Enough']);
        const single = await studio.release(SINGLE);
        expect(
            step(single, 'post_release_shoot')?.shoot?.sharedWith.map((shared) => [
                shared.release.title,
                shared.templateKey,
                shared.deadline,
                shared.daysApart,
            ]),
        ).toEqual([['Untitled EP', 'video_shoot', '2027-08-13', 0]]);
        expect(step(ep, 'video_shoot')?.shoot?.sharedWith.map((shared) => [shared.templateKey, shared.deadline, shared.daysApart])).toEqual(
            [['post_release_shoot', '2027-08-13', 0]],
        );
        expect(step(single, 'video_shoot')?.shoot).toBeNull();
    });
});
