import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COPY } from '../../../../integrations/super-productivity/src/copy';
import { Bridge, freshState } from '../../../../integrations/super-productivity/src/core';
import type { FilePort } from '../../../../integrations/super-productivity/src/types';
import type { TaskFeed, TaskJournalEvent } from '../../../../src/contract/taskFeed';
import { FakePluginApi, FakeUi } from '../../../support/FakePluginApi';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const NOW = '2027-07-01T09:00:00+02:00';
const EPOCH = 'k3Jd9aQe';

describe('Super Productivity task sharing (T1–T12)', () => {
    let dir: TempDir;
    let app: TestKernel;
    let studio: Studio;
    let dm: string;
    let lsfu: string;
    let single: string;
    let keys: Record<string, string>;
    const k = (day: string): string => keys[day] ?? `missing:${day}`;

    const boot = (): TestKernel =>
        TestKernel.boot({
            now: NOW,
            userDataDir: dir.join('userData'),
            spBridgeDir: dir.join('bridge'),
            pluginArchive: dir.join('resources', 'injust-releases-sp.zip'),
        });

    const feedPath = (): string => dir.join('userData', 'super-productivity', 'tasks.json');
    const feed = (): TaskFeed => JSON.parse(readFileSync(feedPath(), 'utf8')) as TaskFeed;
    const instance = (): string => feed().instance;

    const writeJournal = (events: Omit<TaskJournalEvent, 'instance'>[], options: { epoch?: string; instance?: string } = {}): void => {
        mkdirSync(dir.join('bridge'), { recursive: true });
        const owner = options.instance ?? instance();
        writeFileSync(
            dir.join('bridge', 'journal.json'),
            JSON.stringify({
                format: 'injust-releases/sp-journal',
                version: 1,
                epoch: options.epoch ?? EPOCH,
                plugin: '1.0.0',
                sp: '17.1.7',
                writtenAt: '2027-07-01T07:10:00.000Z',
                feedSeen: { instance: owner, seq: 1, at: '2027-07-01T07:05:00.000Z' },
                events: events.map((event) => ({ ...event, instance: owner })),
            }),
        );
    };

    beforeEach(async () => {
        dir = createTempDir();
        app = boot();
        studio = new Studio(app);
        dm = await studio.createSong('Darkest Memories');
        lsfu = await studio.createSong('Life’s So Fucked Up');
        single = await studio.createRelease('Life’s So Fucked Up', 'single', '2027-07-30');
        await studio.addTrack(single, lsfu);
        await app.data('start-promotion', { songId: dm, on: '2027-07-01' });
        keys = Object.fromEntries(
            (await app.data('show-publishing', {})).posts.filter((one) => one.origin === 'rhythm').map((one) => [one.day, one.key]),
        );
        await studio.setStage(dm, 'ideation', 'done');
        await studio.setStage(dm, 'composition', 'done');
    });

    afterEach(() => {
        app.close();
        dir.dispose();
    });

    it('T2 a song-less untitled episode goes out under its series’ name, its notes starting with the series and number', async () => {
        const created = await app.data('create-series', {
            name: '1 Hour / 1 Inspiration',
            premise: null,
            rules: null,
            videos: [{ day: 1, kind: null }],
            videosPerShoot: 1,
            everyDays: 7,
            firstOn: '2027-07-02',
            state: 'pilot',
        });
        const id = created.series.find((series) => series.name === '1 Hour / 1 Inspiration')?.id ?? '';
        await app.data('configure-task-sharing', { enabled: true });
        const episode = feed().open.find((item) => item.id === `post:e:${id}:2027-07-02`);
        expect(episode).toMatchObject({ kind: 'post', due: '2027-07-02', title: '1 Hour / 1 Inspiration' });
        expect(episode?.block.split('\n')[0]).toBe('1 Hour / 1 Inspiration, #1.');
    });

    it('R30 adds the kind to the own title of a post of a series with several videos', async () => {
        const created = await app.data('create-series', {
            name: 'Two',
            premise: null,
            rules: null,
            videos: [
                { day: 1, kind: 'performance' },
                { day: 2, kind: null },
            ],
            videosPerShoot: 1,
            everyDays: 7,
            firstOn: '2027-07-02',
            state: 'active',
        });
        const id = created.series.find((series) => series.name === 'Two')?.id ?? '';
        const content = { songId: null, kind: 'performance' as const, title: 'Take', notes: null, seriesId: id };
        await app.data('edit-post', { ...content, key: `e:${id}:2027-07-02` });
        await app.data('configure-task-sharing', { enabled: true });
        expect(feed().open.find((item) => item.id === `post:e:${id}:2027-07-02`)?.title).toBe('Take (Performance)');
    });

    it('T1 is off by default and writes nothing', async () => {
        const settings = await app.data('show-settings', {});
        expect(settings.taskSharing).toMatchObject({
            enabled: false,
            pluginAvailable: false,
            lastFeedAt: null,
            lastSeenAt: null,
            refusals: [],
        });
        expect(settings.taskSharing.feedFile).toBe(feedPath());
        expect(existsSync(dir.join('userData', 'super-productivity'))).toBe(false);
        expect(app.kernel.database.all('SELECT * FROM task_sharing')).toEqual([]);
    });

    it('T1–T4 switching on creates this install’s row and writes a complete task file atomically, inside the data folder only', async () => {
        const settings = await app.data('configure-task-sharing', { enabled: true });
        expect(settings.taskSharing).toMatchObject({ enabled: true, lastError: null });
        expect(readdirSync(dir.join('userData', 'super-productivity'))).toEqual(['tasks.json']);
        expect(existsSync(dir.join('bridge'))).toBe(false);
        expect(readdirSync(dir.path).sort()).toEqual(['home', 'userData'].filter((name) => existsSync(dir.join(name))).sort());
        const file = feed();
        expect(file).toMatchObject({
            format: 'injust-releases/task-feed',
            version: 1,
            seq: 1,
            today: '2027-07-01',
            language: 'en',
            state: 'on',
            journal: { epoch: null, appliedThrough: 0, refused: [] },
        });
        expect(file.instance).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/u);
        const cover = file.open.find((item) => item.title === 'Cover reveal: Life’s So Fucked Up');
        expect(cover).toMatchObject({ kind: 'step', due: '2027-07-09', tags: ['Life’s So Fucked Up'] });
        expect(cover?.block).toBe(
            'Life’s So Fucked Up, due Fri 9 Jul (D−21).\nVideo: Cover reveal, Life’s So Fucked Up.\nInstagram Reels first, then TikTok and YouTube Shorts.',
        );
        expect(cover?.rev).toMatch(/^[0-9a-f]{8}$/u);
        expect(file.open.some((item) => item.title === 'Final mixes approved')).toBe(false);
        const mixing = file.open.find((item) => item.title === 'Mixing: Life’s So Fucked Up');
        expect(mixing).toMatchObject({ kind: 'stage', tags: ['Life’s So Fucked Up'] });
        expect(mixing?.block).toMatch(/^Needed for Final mixes approved \(Life’s So Fucked Up\), .+: 0 of 1 mixed\.$/u);
        const studioStage = file.open.find((item) => item.title === 'Arrangement: Darkest Memories');
        expect(studioStage).toMatchObject({ kind: 'stage', due: null, tags: ['Studio'], block: 'Current stage, 3 of 13.' });
        const today = file.open.find((item) => item.id === `post:${k('2027-07-01')}`);
        expect(today).toMatchObject({
            kind: 'post',
            due: '2027-07-01',
            tags: ['Posts'],
            title: 'Performance: Darkest Memories',
        });
        expect(today?.block.split('\n')[0]).toMatch(/^Performance, #\d+\.$/u);
        expect(today?.block.split('\n')[1]).toBe('Instagram Reels first, then TikTok and YouTube Shorts.');
        expect(file.open.every((item) => /^(step|stage|post|shoot|cut):/u.test(item.id))).toBe(true);
        expect(file.open.some((item) => item.id.startsWith('post:s:'))).toBe(false);
        expect(
            file.open
                .filter((item) => item.kind === 'post')
                .every((item) => item.due !== null && item.due >= '2027-07-01' && item.due <= '2027-08-26'),
        ).toBe(true);
        expect(file.open.every((item) => item.block.split('\n').every((line) => !/^[#+@]/u.test(line)))).toBe(true);
        expect(file.closed.map((item) => item.id)).toContain(`stage:${(await studio.stage(dm, 'composition')).id}`);
    });

    it('T4 publishes again 2 s after a command, with the next seq', async () => {
        await app.data('configure-task-sharing', { enabled: true });
        const scheduler = app.kernel.taskScheduler;
        app.clock.advance(1000);
        await studio.setStage(dm, 'arrangement', 'done');
        expect(scheduler.publishDue(app.clock.now())).toBe(false);
        app.clock.advance(2000);
        expect(scheduler.publishDue(app.clock.now())).toBe(true);
        await app.kernel.handlers.publishTaskFeed.attempt();
        expect(feed().seq).toBe(2);
        expect(feed().open.some((item) => item.title === 'Vocal melody: Darkest Memories')).toBe(true);
        expect(scheduler.pending()).toBe(false);
    });

    it('T1 switching off writes a paused file and never deletes it', async () => {
        await app.data('configure-task-sharing', { enabled: true });
        const settings = await app.data('configure-task-sharing', { enabled: false });
        expect(settings.taskSharing.enabled).toBe(false);
        expect(feed()).toMatchObject({ state: 'paused', seq: 2, open: [], closed: [] });
        await app.data('configure-task-sharing', { enabled: true });
        expect(feed()).toMatchObject({ state: 'on', seq: 3 });
    });

    it('a task file that can’t be written leaves sharing off with the reason', async () => {
        writeFileSync(dir.join('userData', 'super-productivity'), 'not a folder');
        expect(await app.invoke('configure-task-sharing', { enabled: true })).toMatchObject({
            ok: false,
            error: { type: 'tasks.feed_unwritable' },
        });
        const settings = await app.data('show-settings', {});
        expect(settings.taskSharing).toMatchObject({ enabled: false, lastError: 'tasks.feed_unwritable' });
    });

    describe('applying the journal (T5–T8)', () => {
        beforeEach(async () => {
            await app.data('configure-task-sharing', { enabled: true });
        });

        it('applies each event once, with the tick’s time, and records refusals with their reasons', async () => {
            const cover = await studio.planStep(single, 'cover_reveal');
            const mix = await studio.planStep(single, 'mix_approved');
            const lyrics = await studio.stage(dm, 'lyrics');
            writeJournal([
                { seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:30:00.000Z' },
                { seq: 2, item: `post:${k('2027-07-03')}`, type: 'done', at: '2027-07-01T06:40:00.000Z' },
                { seq: 3, item: `stage:${lyrics.id}`, type: 'done', at: '2027-07-01T06:50:00.000Z' },
                { seq: 4, item: `step:${mix.id}`, type: 'done', at: '2027-07-01T06:55:00.000Z' },
                { seq: 5, item: 'step:01J00000000000000000000000', type: 'done', at: '2027-07-01T06:55:00.000Z' },
            ]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 2, refused: 2, acknowledged: 5 });
            expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({
                status: 'done',
                completedAt: '2027-07-01T06:30:00.000Z',
            });
            expect(app.kernel.database.get('SELECT slot, status, completed_at FROM posts WHERE blank = 0')).toEqual({
                slot: k('2027-07-03'),
                status: 'done',
                completed_at: '2027-07-01T06:40:00.000Z',
            });
            const settings = await app.data('show-settings', {});
            expect(settings.taskSharing).toMatchObject({
                lastAppliedCount: 2,
                lastAppliedAt: '2027-07-01T07:00:00.000Z',
                lastSeenAt: '2027-07-01T07:05:00.000Z',
                journalIssue: null,
            });
            expect(settings.taskSharing.refusals.map((refusal) => [refusal.title, refusal.error.type])).toEqual([
                ['Final mixes approved', 'step.gated_automatic'],
                ['Lyrics: Darkest Memories', 'stage.lyrics_before_melody'],
            ]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 0, refused: 0, acknowledged: 0 });
            await app.kernel.handlers.publishTaskFeed.attempt();
            expect(feed().journal).toMatchObject({ epoch: EPOCH, appliedThrough: 5 });
            expect(feed().journal.refused.map((refusal) => refusal.event)).toEqual([3, 4]);
            expect(feed().closed.map((item) => item.id)).toEqual(
                expect.arrayContaining([`step:${cover.id}`, `post:${k('2027-07-03')}`]) as unknown,
            );
        });

        it('V14 shares the next shoot and the cut of each shot video, and applies their ticks and unticks', async () => {
            await app.kernel.handlers.publishTaskFeed.attempt();
            const shoot = feed().open.find((item) => item.id.startsWith('shoot:'));
            expect(shoot).toMatchObject({ id: `shoot:${k('2027-07-01')}`, kind: 'post', due: '2027-07-01', tags: ['Shoot'] });
            const size = Number(/^Shoot (\d+) videos: Performance$/u.exec(shoot?.title ?? '')?.[1] ?? 0);
            expect(size).toBeGreaterThan(1);
            expect(shoot?.block.split('\n')).toEqual(expect.arrayContaining(['The first one goes out Thu 1 Jul.']) as unknown);
            expect(feed().open.some((item) => item.id.startsWith('cut:'))).toBe(false);

            writeJournal([{ seq: 1, item: `shoot:${k('2027-07-01')}`, type: 'done', at: '2027-07-01T06:30:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            const shotAt = (at: string): unknown => app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE shot_at = :at', { at });
            expect(shotAt('2027-07-01T06:30:00.000Z')).toEqual({ n: size });
            expect(app.kernel.database.all('SELECT day FROM shoots')).toEqual([{ day: '2027-07-01' }]);
            expect(app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE shoot_id IS NOT NULL')).toEqual({ n: size });
            await app.kernel.handlers.publishTaskFeed.attempt();
            expect(feed().open.find((item) => item.id === `cut:${k('2027-07-01')}`)).toMatchObject({
                kind: 'post',
                due: '2027-07-01',
                tags: ['Cut'],
                title: 'Cut: Performance, Darkest Memories',
            });
            expect(feed().open.some((item) => item.id === `shoot:${k('2027-07-01')}`)).toBe(false);
            expect(feed().closed).toContainEqual({ id: `shoot:${k('2027-07-01')}`, status: 'done', at: '2027-07-01T06:30:00.000Z' });

            writeJournal([{ seq: 2, item: `cut:${k('2027-07-01')}`, type: 'done', at: '2027-07-01T06:45:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            await app.kernel.handlers.publishTaskFeed.attempt();
            expect(feed().open.some((item) => item.id === `cut:${k('2027-07-01')}`)).toBe(false);
            expect(feed().closed).toContainEqual({ id: `cut:${k('2027-07-01')}`, status: 'done', at: '2027-07-01T06:45:00.000Z' });
            expect(app.kernel.database.get('SELECT status FROM posts WHERE slot = :key', { key: k('2027-07-01') })).toEqual({
                status: 'in_progress',
            });

            writeJournal([{ seq: 3, item: `shoot:${k('2027-07-01')}`, type: 'reopened', at: '2027-07-01T06:50:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect(shotAt('2027-07-01T06:30:00.000Z')).toEqual({ n: 1 });
            expect(app.kernel.database.all('SELECT day FROM shoots')).toEqual([{ day: '2027-07-01' }]);
            expect(app.kernel.database.get('SELECT slot, cut_at FROM posts WHERE shot_at IS NOT NULL')).toEqual({
                slot: k('2027-07-01'),
                cut_at: '2027-07-01T06:45:00.000Z',
            });
        });

        it('T3 shares one shoot task per series, and a tick marks that series’ videos only', async () => {
            const created = await app.data('create-series', {
                name: '1 Hour / 1 Song',
                premise: null,
                rules: null,
                videos: [{ day: 1, kind: null }],
                videosPerShoot: 1,
                everyDays: 7,
                firstOn: '2027-07-06',
                state: 'active',
            });
            const id = created.series.find((series) => series.name === '1 Hour / 1 Song')?.id ?? '';
            await app.kernel.handlers.publishTaskFeed.attempt();
            const episode = `e:${id}:2027-07-06`;
            const shoot = feed().open.find((item) => item.id === `shoot:${episode}`);
            expect(shoot?.title).toBe('Shoot 1 video: 1 Hour / 1 Song');
            expect(feed().open.filter((item) => item.id.startsWith('shoot:')).length).toBeGreaterThan(1);

            writeJournal([{ seq: 1, item: `shoot:${episode}`, type: 'done', at: '2027-07-01T06:30:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect(app.kernel.database.all('SELECT series_id FROM shoots')).toEqual([{ series_id: id }]);
            expect(app.kernel.database.all('SELECT slot FROM posts WHERE shot_at IS NOT NULL')).toEqual([{ slot: episode }]);

            writeJournal([{ seq: 2, item: `shoot:${episode}`, type: 'reopened', at: '2027-07-01T06:50:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect(app.kernel.database.all('SELECT slot FROM posts WHERE shot_at IS NOT NULL')).toEqual([]);
        });

        it('V5 shares a posting step as its video, gives it a cut task once shot, and applies a tick on that cut', async () => {
            const cover = await studio.planStep(single, 'cover_reveal');
            const key = `s:${cover.id}`;
            await app.data('set-video-progress', { keys: [key], progress: 'shot' });
            await app.kernel.handlers.publishTaskFeed.attempt();
            expect(feed().open.find((item) => item.id === `step:${cover.id}`)).toMatchObject({
                kind: 'step',
                title: 'Cover reveal: Life’s So Fucked Up',
                tags: ['Life’s So Fucked Up'],
            });
            expect(feed().open.find((item) => item.id === `cut:${key}`)).toMatchObject({
                kind: 'post',
                due: '2027-07-09',
                tags: ['Cut'],
                title: 'Cut: Cover reveal, Life’s So Fucked Up',
            });
            expect(feed().open.some((item) => item.id === `post:${key}`)).toBe(false);
            writeJournal([{ seq: 1, item: `cut:${key}`, type: 'done', at: '2027-07-01T06:45:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect(app.kernel.database.get('SELECT cut_at FROM posts WHERE slot = :key', { key })).toEqual({
                cut_at: '2027-07-01T06:45:00.000Z',
            });
            expect((await studio.planStep(single, 'cover_reveal')).status).toBe('in_progress');
        });

        it('applies exactly once across a restart, restarts the count with a new epoch and ignores another instance', async () => {
            const cover = await studio.planStep(single, 'cover_reveal');
            const tracklist = await studio.planStep(single, 'presave_live');
            writeJournal([
                { seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:30:00.000Z' },
                { seq: 2, item: `step:${tracklist.id}`, type: 'done', at: '2027-07-01T06:31:00.000Z' },
            ]);
            await app.kernel.handlers.applyTaskJournal.handle();
            await studio.setStep(single, 'cover_reveal', 'todo');
            app.close();
            app = boot();
            studio = new Studio(app);
            const snippet = await studio.planStep(single, 'snippet_posted');
            writeJournal([
                { seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:30:00.000Z' },
                { seq: 2, item: `step:${tracklist.id}`, type: 'done', at: '2027-07-01T06:31:00.000Z' },
                { seq: 3, item: `step:${snippet.id}`, type: 'done', at: '2027-07-01T06:32:00.000Z' },
            ]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1, acknowledged: 1 });
            expect((await studio.planStep(single, 'cover_reveal')).status).toBe('todo');
            writeJournal([{ seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:45:00.000Z' }], { epoch: 'newEpoch' });
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect((await studio.planStep(single, 'cover_reveal')).status).toBe('done');
            writeJournal([{ seq: 2, item: `step:${cover.id}`, type: 'reopened', at: '2027-07-01T06:50:00.000Z' }], {
                epoch: 'newEpoch',
                instance: '01JB0000000000000000000000',
            });
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 0, refused: 0, acknowledged: 0 });
            expect((await app.data('show-settings', {})).taskSharing.journalIssue).toBe('other_instance');
            expect((await studio.planStep(single, 'cover_reveal')).status).toBe('done');
        });

        it('reopens only when the untick is later than the close in Injust (T7)', async () => {
            const cover = await studio.planStep(single, 'cover_reveal');
            await studio.setStep(single, 'cover_reveal', 'done');
            writeJournal([{ seq: 1, item: `step:${cover.id}`, type: 'reopened', at: '2027-07-01T06:00:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 0, refused: 1 });
            expect((await app.data('show-settings', {})).taskSharing.refusals[0]?.error.type).toBe('tasks.closed_later_in_injust');
            writeJournal([
                { seq: 1, item: `step:${cover.id}`, type: 'reopened', at: '2027-07-01T06:00:00.000Z' },
                { seq: 2, item: `step:${cover.id}`, type: 'reopened', at: '2027-07-01T07:30:00.000Z' },
            ]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect((await studio.planStep(single, 'cover_reveal')).status).toBe('todo');
        });

        it('skips an item, and reports a journal it can’t read', async () => {
            const lsfuMixing = await studio.stage(lsfu, 'mixing');
            writeJournal([{ seq: 1, item: `stage:${lsfuMixing.id}`, type: 'skipped', at: '2027-07-01T06:30:00.000Z' }]);
            await app.kernel.handlers.applyTaskJournal.handle();
            expect((await studio.stage(lsfu, 'mixing')).status).toBe('skipped');
            writeFileSync(dir.join('bridge', 'journal.json'), '{"format":"something-else","version":1,"events":[]}');
            await app.kernel.handlers.applyTaskJournal.handle();
            expect((await app.data('show-settings', {})).taskSharing.journalIssue).toBe('unknown_format');
            writeFileSync(dir.join('bridge', 'journal.json'), '{"format":"injust-releases/sp-journal","version":2,"events":[]}');
            await app.kernel.handlers.applyTaskJournal.handle();
            expect((await app.data('show-settings', {})).taskSharing.journalIssue).toBe('newer_version');
        });

        it('never reads the journal while sharing is off', async () => {
            const cover = await studio.planStep(single, 'cover_reveal');
            await app.data('configure-task-sharing', { enabled: false });
            writeJournal([{ seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:30:00.000Z' }]);
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 0, refused: 0, acknowledged: 0 });
        });
    });

    describe('save-sp-plugin (B8, T12)', () => {
        it('copies the bundled zip to the path of main’s save dialog, through a part file, adding .zip', async () => {
            const archive = dir.join('resources', 'injust-releases-sp.zip');
            mkdirSync(dirname(archive), { recursive: true });
            writeFileSync(archive, Buffer.from([0x50, 0x4b, 0x05, 0x06, 1, 2, 3]));
            expect((await app.data('show-settings', {})).taskSharing.pluginAvailable).toBe(true);
            mkdirSync(dir.join('Downloads'));
            app.native.dialogs.answerSave(dir.join('Downloads', 'Injust plugin'));
            expect(await app.data('save-sp-plugin', {})).toEqual({ canceled: false, file: dir.join('Downloads', 'Injust plugin.zip') });
            expect(readFileSync(dir.join('Downloads', 'Injust plugin.zip'))).toEqual(readFileSync(archive));
            expect(readdirSync(dir.join('Downloads'))).toEqual(['Injust plugin.zip']);
            expect(app.native.dialogs.saved).toEqual([
                { purpose: 'save-sp-plugin', defaultName: 'Injust Release for Super Productivity.zip' },
            ]);
            app.native.dialogs.answerSave(null);
            expect(await app.data('save-sp-plugin', {})).toEqual({ canceled: true });
        });

        it('says the plugin is missing before opening any dialog', async () => {
            expect(await app.invoke('save-sp-plugin', {})).toMatchObject({ ok: false, error: { type: 'tasks.plugin_unavailable' } });
            expect(app.native.dialogs.saved).toEqual([]);
        });

        it('refuses a path in its payload, like every write channel', async () => {
            const target = dir.join('master.wav');
            writeFileSync(target, 'precious master');
            const before = statSync(target).mtimeMs;
            expect(await app.invoke('save-sp-plugin', { path: target })).toMatchObject({
                ok: false,
                error: { type: 'validation', violations: [{ key: 'unexpected_field' }] },
            });
            expect(statSync(target).mtimeMs).toBe(before);
        });
    });

    it('§10.9 full loop without Super Productivity: file → plugin core → journal → Injust → acknowledgement', async () => {
        await app.data('configure-task-sharing', { enabled: true });
        const files: FilePort = {
            statFeed: () => {
                try {
                    const stats = statSync(feedPath());
                    return Promise.resolve({ size: stats.size, mtimeMs: stats.mtimeMs });
                } catch {
                    return Promise.resolve(null);
                }
            },
            readFeed: () => Promise.resolve(readFileSync(feedPath(), 'utf8')),
            writeJournal: (text) => {
                mkdirSync(dir.join('bridge'), { recursive: true });
                writeFileSync(dir.join('bridge', 'journal.json'), text);
                return Promise.resolve();
            },
        };
        const api = new FakePluginApi();
        const state = freshState(EPOCH);
        const bridge = new Bridge(api, files, new FakeUi(), state, COPY.en, { sp: '17.1.7' });
        const now = Date.parse('2027-07-01T07:00:00Z');
        await bridge.cycle(now);
        const cover = await studio.planStep(single, 'cover_reveal');
        const mapped = state.items[`step:${cover.id}`];
        expect(api.task(mapped?.task ?? '')).toMatchObject({
            title: 'Cover reveal: Life’s So Fucked Up',
            dueDay: '2027-07-09',
            isDone: false,
        });
        expect(api.task(state.items[`post:${k('2027-07-01')}`]?.task ?? '').title).toBe('Performance: Darkest Memories');
        api.tick(mapped?.task ?? '', Date.parse('2027-07-01T06:58:00Z'));
        await bridge.cycle(now + 1000);
        expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
        expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({ status: 'done', completedAt: '2027-07-01T06:58:00.000Z' });
        expect(await app.kernel.handlers.publishTaskFeed.attempt()).toMatchObject({ error: null });
        expect(feed().journal.appliedThrough).toBe(1);
        await bridge.cycle(now + 2000);
        expect(state.pending).toEqual([]);
        expect(api.task(mapped?.task ?? '').isDone).toBe(true);
        expect((await app.data('show-settings', {})).taskSharing.lastSeenAt).toBe('2027-07-01T07:00:00.000Z');
    });
});
