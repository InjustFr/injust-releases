import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TaskFeed } from '../../../../src/contract/taskFeed';
import { MOSSYDEW_ANSWER_MAX_BYTES } from '../../../../src/main/Tasks/Infrastructure/Http/HttpMossyDewApi';
import { MOSSYDEW_TIMEOUT_MS } from '../../../../src/main/Tasks/Infrastructure/Http/MossyDewRequest';
import { FakeMossyDew, type Fault, type Kind } from '../../../support/FakeMossyDew';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const NOW = '2027-07-01T09:00:00+02:00';
const TOKEN = 'mossydew-token-4f1c';
const PRIVATE = 'Call the dentist';
const LAST_DAY = '2027-07-15';

describe('MossyDew task sharing over its API (T14–T17)', () => {
    let dir: TempDir;
    let app: TestKernel;
    let studio: Studio;
    let mossydew: FakeMossyDew;
    let url: string;
    let single: string;
    let cover: string;

    beforeEach(async () => {
        dir = createTempDir();
        app = TestKernel.boot({ now: NOW, userDataDir: dir.join('userData'), spBridgeDir: dir.join('bridge') });
        mossydew = new FakeMossyDew(TOKEN, () => app.clock.now().toString());
        url = await mossydew.start();
        studio = new Studio(app);
        const song = await studio.createSong('Life’s So Fucked Up');
        single = await studio.createRelease('Life’s So Fucked Up', 'single', '2027-07-30');
        await studio.addTrack(single, song);
        cover = `step:${(await studio.planStep(single, 'cover_reveal')).id}`;
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        app.close();
        await mossydew.stop();
        dir.dispose();
    });

    const switchOn = (token = TOKEN, address = `${url}/`) =>
        app.invoke('configure-task-sharing', { enabled: true, target: 'mossydew', url: address, token });

    const sync = async () => {
        app.clock.advance(30_000);
        return app.kernel.handlers.taskSync.read();
    };

    const coverStatus = async () => (await studio.planStep(single, 'cover_reveal')).status;

    const links = () => app.kernel.database.all<{ item: string; done: number }>('SELECT * FROM mossydew_links ORDER BY item');

    const view = async () => (await app.data('show-settings', {})).taskSharing;

    const planned = () => {
        const sharing = app.kernel.database.get<{ instance_id: string }>('SELECT instance_id FROM task_sharing');
        expect(sharing).toBeDefined();
        return Object.keys(mossydew.shared()).sort();
    };

    const reschedule = (releaseOn: string) => app.data('reschedule-release', { id: single, releaseOn, shiftSingles: false });

    const logged = (): string =>
        JSON.stringify([app.logger.errors, app.logger.infos], (_key, value: unknown) =>
            value instanceof Error ? `${value.message} ${value.stack ?? ''} ${String(value.cause)}` : value,
        );

    it('T16 the first sync creates the late, near and undated items as plain tasks of Injust, then sends nothing', async () => {
        mossydew.add({ title: PRIVATE });
        const envelope = await switchOn();
        expect(envelope.ok).toBe(true);
        expect(mossydew.projects).toEqual([{ id: 'project-1', name: 'Injust', color: 'berry' }]);
        const task = mossydew.must(cover);
        expect(task).toMatchObject({
            title: 'Cover reveal: Life’s So Fucked Up · Life’s So Fucked Up',
            projectId: 'project-1',
            dueOn: '2027-07-09',
            done: false,
        });
        expect(task.notes).toContain('due Fri 9 Jul');
        expect(task.externalRevision).toMatch(/^[0-9a-f]{8}$/u);
        const shared = [...mossydew.tasks.values()].filter((one) => one.externalId !== null);
        expect(shared.every((one) => one.dueOn === null || one.dueOn <= LAST_DAY)).toBe(true);
        expect(planned()).toEqual(links().map((link) => link.item));
        expect(mossydew.operations().every((operation) => !('plannedOn' in operation))).toBe(true);
        expect(existsSync(dir.join('userData', 'super-productivity'))).toBe(false);
        const before = mossydew.batches().length;
        await sync();
        await sync();
        expect(mossydew.batches()).toHaveLength(before);
        expect(mossydew.projects).toHaveLength(1);
        expect(await view()).toMatchObject({
            enabled: true,
            target: 'mossydew',
            mossydewUrl: url,
            tokenStored: true,
            lastError: null,
            lastSeenAt: app.clock.now().toString(),
            journalIssue: null,
        });
        expect(JSON.stringify(await view())).not.toContain(TOKEN);
        expect(JSON.stringify(app.kernel.database.all('SELECT * FROM task_sharing'))).not.toContain(TOKEN);
        expect(JSON.stringify(links())).not.toContain('task-0001');
    });

    it('T16 rewrites a task only when its revision changed, keeping the edits made in MossyDew', async () => {
        await switchOn();
        mossydew.must(cover).title = 'My own title';
        mossydew.must(cover).updatedAt = app.clock.now().toString();
        await sync();
        expect(mossydew.must(cover).title).toBe('My own title');
        const before = mossydew.must(cover).externalRevision;
        await app.data('edit-release', {
            id: single,
            title: 'Renamed',
            tone: 'berry',
            upc: null,
            notes: null,
        });
        await sync();
        expect(mossydew.must(cover)).toMatchObject({ title: 'Cover reveal: Life’s So Fucked Up · Renamed' });
        expect(mossydew.must(cover).externalRevision).not.toBe(before);
    });

    it('T7 applies a tick, an untick and a deletion made in MossyDew, and a tick then deletion between two syncs', async () => {
        await switchOn();
        mossydew.tick(cover);
        expect(await sync()).toMatchObject({ applied: 1, refused: 0 });
        expect(await coverStatus()).toBe('done');
        app.clock.advance(1000);
        mossydew.untick(cover);
        expect(await sync()).toMatchObject({ applied: 1 });
        expect(await coverStatus()).toBe('todo');
        mossydew.remove(cover);
        expect(await sync()).toMatchObject({ applied: 1 });
        expect(await coverStatus()).toBe('skipped');
        expect(mossydew.of(cover)).toBeNull();
        await studio.setStep(single, 'cover_reveal', 'todo');
        await sync();
        mossydew.tick(cover);
        mossydew.remove(cover);
        expect(await sync()).toMatchObject({ applied: 1 });
        expect(await coverStatus()).toBe('done');
        await sync();
        expect(mossydew.of(cover)).toBeNull();
    });

    it('T16 completes a task whose item is done here, and reopens it when the item is reopened here', async () => {
        await switchOn();
        await studio.setStep(single, 'cover_reveal', 'done');
        await sync();
        expect(mossydew.must(cover).done).toBe(true);
        app.clock.advance(1000);
        await studio.setStep(single, 'cover_reveal', 'todo');
        await sync();
        expect(mossydew.must(cover).done).toBe(false);
        await sync();
        expect(await coverStatus()).toBe('todo');
    });

    it('T7 completes again a task unticked before the item was closed here, and says why', async () => {
        await switchOn();
        await studio.setStep(single, 'cover_reveal', 'done');
        await sync();
        const early = app.clock.now().toString();
        await studio.setStep(single, 'cover_reveal', 'todo');
        app.clock.advance(60_000);
        await studio.setStep(single, 'cover_reveal', 'done');
        Object.assign(mossydew.must(cover), { done: false, completedAt: null, updatedAt: early });
        app.kernel.database.exec("UPDATE task_sharing SET mossydew_cursor = '2027-07-01T00:00:00+00:00'");
        expect(await sync()).toMatchObject({ applied: 0, refused: 1 });
        expect(await coverStatus()).toBe('done');
        expect(mossydew.must(cover).done).toBe(true);
        expect((await view()).refusals.map((refusal) => refusal.error.type)).toEqual(['tasks.closed_later_in_injust']);
    });

    it('T16b never reads its own complete or reopen, whose answer was lost, as a change made in MossyDew', async () => {
        await switchOn();
        const close = async (status: 'done' | 'todo'): Promise<void> => {
            app.clock.advance(1000);
            await studio.setStep(single, 'cover_reveal', status);
        };
        const lost = async (status: 'done' | 'todo'): Promise<void> => {
            await close(status);
            mossydew.faults.set('batch', 'drop-after');
            await sync();
            mossydew.faults.clear();
        };
        await lost('done');
        expect(mossydew.must(cover).done).toBe(true);
        await close('todo');
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect([await coverStatus(), mossydew.must(cover).done]).toEqual(['todo', false]);
        await close('done');
        await sync();
        await lost('todo');
        expect(mossydew.must(cover).done).toBe(false);
        await close('done');
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect([await coverStatus(), mossydew.must(cover).done]).toEqual(['done', true]);
        await close('todo');
        await sync();
        await lost('done');
        mossydew.remove(cover);
        await close('todo');
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect([await coverStatus(), mossydew.must(cover).done]).toEqual(['todo', false]);
        expect((await view()).refusals).toEqual([]);
    });

    it('T16b keeps a task with open subtasks open and tries again, never reopening its finished item', async () => {
        await switchOn();
        mossydew.subtasked.add(cover);
        await studio.setStep(single, 'cover_reveal', 'done');
        expect((await sync()).error).toBeNull();
        expect(links()).toContainEqual(expect.objectContaining({ item: cover, done: 0 }) as unknown);
        app.clock.advance(1000);
        mossydew.must(cover).updatedAt = app.clock.now().toString();
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect(await coverStatus()).toBe('done');
        expect(app.logger.errors).toEqual([]);
        mossydew.subtasked.clear();
        await sync();
        expect(mossydew.must(cover).done).toBe(true);
    });

    it('T16 deletes the open task of a skipped item, never a done one', async () => {
        await switchOn();
        await studio.setStep(single, 'cover_reveal', 'skipped');
        await sync();
        expect(mossydew.of(cover)).toBeNull();
        expect(await sync()).toMatchObject({ applied: 0 });
        expect(await coverStatus()).toBe('skipped');
        await studio.setStep(single, 'cover_reveal', 'todo');
        await sync();
        mossydew.tick(cover);
        await sync();
        await studio.setStep(single, 'cover_reveal', 'todo');
        await studio.setStep(single, 'cover_reveal', 'skipped');
        await sync();
        expect(mossydew.of(cover)).not.toBeNull();
    });

    it('T16 removes a task moved past 14 days and brings it back, without skipping the item', async () => {
        await switchOn();
        await reschedule('2027-09-30');
        await sync();
        expect(mossydew.of(cover)).toBeNull();
        await sync();
        expect(await coverStatus()).toBe('todo');
        await reschedule('2027-07-30');
        await sync();
        expect(mossydew.must(cover).done).toBe(false);
        expect(await coverStatus()).toBe('todo');
    });

    it('adopts the tasks MossyDew already has: no duplicate, no rewrite, and a done task counts as ticked', async () => {
        await switchOn();
        const count = mossydew.tasks.size;
        const [first, second] = [...mossydew.tasks.values()].filter((task) => task.externalId !== cover);
        if (first === undefined || second === undefined) {
            throw new Error('Three shared items expected');
        }
        first.title = 'My own title';
        second.externalRevision = 'old';
        second.title = 'Stale';
        mossydew.tick(cover);
        const sent = mossydew.operations().length;
        app.kernel.database.exec('DELETE FROM mossydew_links; UPDATE task_sharing SET mossydew_cursor = NULL, mossydew_url = NULL');
        expect((await switchOn()).ok).toBe(true);
        const since = mossydew.operations().slice(sent);
        expect(since.filter((operation) => operation.op !== 'delete')).toEqual([
            expect.objectContaining({ op: 'edit', id: second.id }) as unknown,
        ]);
        expect(mossydew.tasks.size).toBe(count - since.filter((operation) => operation.op === 'delete').length);
        expect(first.title).toBe('My own title');
        expect(second.title).not.toBe('Stale');
        expect(await coverStatus()).toBe('done');
    });

    it('T16 changes nothing when the cursor hands the same changes over again', async () => {
        mossydew.overlapMs = 365 * 86_400_000;
        await switchOn();
        mossydew.tick(cover);
        expect(await sync()).toMatchObject({ applied: 1 });
        const sent = mossydew.operations().length;
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect(mossydew.operations()).toHaveLength(sent);
        await studio.setStep(single, 'cover_reveal', 'todo');
        await sync();
        await reschedule('2027-09-30');
        await sync();
        expect(await sync()).toMatchObject({ applied: 0, refused: 0 });
        expect(await coverStatus()).toBe('todo');
    });

    const faults: [Kind, Fault][] = (['changes', 'project', 'batch'] as const).flatMap((kind) =>
        (['drop-before', 'drop-after', { status: 500 }] as const).map((fault): [Kind, Fault] => [kind, fault]),
    );

    it.each(faults)('T17 a failing %s request (%o) then a retry reaches the same state', async (kind, fault) => {
        const faulted = async (): Promise<void> => {
            mossydew.faults.set(kind, fault);
            await sync();
            mossydew.faults.clear();
            await sync();
            await sync();
        };
        await switchOn();
        const first = mossydew.shared();
        app.kernel.database.exec('DELETE FROM mossydew_links; UPDATE task_sharing SET mossydew_cursor = NULL');
        mossydew.tasks.clear();
        await faulted();
        expect(mossydew.shared()).toEqual(first);
        expect(mossydew.tasks.size).toBe(Object.keys(first).length);
        await studio.setStep(single, 'cover_reveal', 'done');
        await faulted();
        expect(mossydew.must(cover).done).toBe(true);
        app.clock.advance(1000);
        await studio.setStep(single, 'cover_reveal', 'todo');
        await faulted();
        expect(mossydew.must(cover).done).toBe(false);
        expect(await coverStatus()).toBe('todo');
        await reschedule('2027-09-30');
        await faulted();
        expect(mossydew.of(cover)).toBeNull();
        expect(await coverStatus()).toBe('todo');
        await reschedule('2027-07-30');
        await faulted();
        const releaseItems = (shared: typeof first) => Object.entries(shared).filter(([id]) => /^(step|stage):/u.test(id));
        expect(releaseItems(mossydew.shared())).toEqual(releaseItems(first));
        expect(Object.keys(mossydew.shared()).sort()).toEqual(links().map((link) => link.item));
        expect(await coverStatus()).toBe('todo');
        expect((await view()).refusals).toEqual([]);
    });

    it('T17 shows a refused token, keeps sharing off and never logs it', async () => {
        const refused = await switchOn('wrong-token');
        expect(refused.ok ? null : refused.error.type).toBe('tasks.mossydew_token_refused');
        expect(await view()).toMatchObject({ enabled: false, lastError: 'tasks.mossydew_token_refused' });
        expect((await switchOn()).ok).toBe(true);
        mossydew.faults.set('changes', { status: 403 });
        expect((await sync()).error?.key).toBe('tasks.mossydew_token_refused');
        expect(logged()).not.toContain('wrong-token');
        expect(logged()).not.toContain(TOKEN);
    });

    it.each<[string, Fault]>([
        ['a redirect', { status: 302, headers: { Location: '/elsewhere' } }],
        ['404', { status: 404 }],
        ['422', { status: 422 }],
        ['500', { status: 500 }],
        ['an answer that is not JSON', { status: 200, body: PRIVATE }],
        ['an answer over the size bound', { status: 200, body: ' '.repeat(MOSSYDEW_ANSWER_MAX_BYTES + 1) }],
        ['a timeout', 'hang'],
    ])('T17 records %s as unreachable, follows nothing and keeps sharing on', async (_name, fault) => {
        mossydew.add({ title: PRIVATE });
        await switchOn();
        const timeout = AbortSignal.timeout.bind(AbortSignal);
        const asked = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => timeout(200));
        mossydew.faults.set('changes', fault);
        expect((await sync()).error?.key).toBe('tasks.mossydew_unreachable');
        expect(asked).toHaveBeenCalledWith(MOSSYDEW_TIMEOUT_MS);
        expect(mossydew.received.some((request) => request.path === '/elsewhere')).toBe(false);
        expect(await view()).toMatchObject({ enabled: true, lastError: 'tasks.mossydew_unreachable' });
        expect(logged()).not.toContain(PRIVATE);
        await studio.setStep(single, 'cover_reveal', 'done');
    });

    it('T17 one refused operation never stops the others; 404 waits for the next read and 422 on complete is retried', async () => {
        mossydew.refuseOperation = (operation) => (operation.externalId === cover ? 500 : null);
        expect((await switchOn()).ok).toBe(true);
        expect(mossydew.of(cover)).toBeNull();
        expect(mossydew.tasks.size).toBeGreaterThan(0);
        mossydew.refuseOperation = () => null;
        await sync();
        await studio.setStep(single, 'cover_reveal', 'done');
        mossydew.refuseOperation = (operation) => (operation.op === 'complete' ? 404 : null);
        await sync();
        expect(links()).toContainEqual(expect.objectContaining({ item: cover, done: 0 }) as unknown);
        mossydew.refuseOperation = (operation) => (operation.op === 'complete' ? 422 : null);
        expect((await sync()).error).toBeNull();
        expect(links()).toContainEqual(expect.objectContaining({ item: cover, done: 0 }) as unknown);
        mossydew.refuseOperation = () => null;
        await sync();
        expect(links()).toContainEqual(expect.objectContaining({ item: cover, done: 1 }) as unknown);
    });

    it('T16 keeps nothing about the tasks that are not ours', async () => {
        const own = mossydew.add({ title: PRIVATE });
        await switchOn();
        await sync();
        const dump = JSON.stringify([links(), app.kernel.database.all('SELECT * FROM task_sharing')]);
        expect(dump).not.toContain(own.id);
        expect(dump).not.toContain(PRIVATE);
        expect(logged()).not.toContain(PRIVATE);
    });

    it('T16 sends at most 200 operations a request and never two syncs at once', async () => {
        await switchOn();
        app.kernel.database.exec(
            `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 250)
                INSERT INTO mossydew_links SELECT 'gone:' || i, 'gone-' || i, NULL, 0, NULL FROM n`,
        );
        const before = mossydew.received.length;
        await Promise.all([app.kernel.handlers.taskSync.read(), app.kernel.handlers.taskSync.publish()]);
        const after = mossydew.received.slice(before);
        expect(after.map((request) => [request.path, request.operations.length])).toEqual([
            ['/api/v1/tasks/changes', 0],
            ['/api/v1/tasks/batch', 200],
            ['/api/v1/tasks/batch', 50],
            ['/api/v1/tasks/changes', 0],
        ]);
    });

    it('T14 switching off or target sends and deletes nothing there, and a new address starts again', async () => {
        await app.data('configure-task-sharing', { enabled: true });
        const file = (): TaskFeed => JSON.parse(readFileSync(dir.join('userData', 'super-productivity', 'tasks.json'), 'utf8')) as TaskFeed;
        await switchOn();
        expect(file()).toMatchObject({ state: 'paused' });
        const count = mossydew.tasks.size;
        mossydew.faults.set('changes', { status: 500 });
        await sync();
        mossydew.faults.clear();
        const sent = mossydew.received.length;
        await app.data('configure-task-sharing', { enabled: false });
        expect(await view()).toMatchObject({ enabled: false, lastError: null });
        await app.data('configure-task-sharing', { enabled: true, target: 'super_productivity' });
        expect(file()).toMatchObject({ state: 'on' });
        expect(mossydew.received).toHaveLength(sent);
        expect(mossydew.tasks.size).toBe(count);
        const refused = await switchOn(TOKEN, 'http://example.com');
        expect(refused.ok ? null : refused.error.type).toBe('tasks.invalid_mossydew_url');
        const other = new FakeMossyDew(TOKEN, () => app.clock.now().toString());
        const address = await other.start();
        try {
            expect((await switchOn(TOKEN, address)).ok).toBe(true);
            expect(other.tasks.size).toBe(count);
            expect(other.received[0]?.path).toBe('/api/v1/tasks/changes');
        } finally {
            await other.stop();
        }
    });

    it('T17 records a MossyDew it cannot reach and never blocks', async () => {
        await switchOn();
        await mossydew.stop();
        expect((await sync()).error?.key).toBe('tasks.mossydew_unreachable');
        expect(await view()).toMatchObject({ enabled: true, lastError: 'tasks.mossydew_unreachable' });
        await studio.setStep(single, 'cover_reveal', 'done');
    });
});
