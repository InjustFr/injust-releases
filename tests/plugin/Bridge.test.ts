import { beforeEach, describe, expect, it } from 'vitest';
import { COPY } from '../../integrations/super-productivity/src/copy';
import { Bridge, DELETE_GRACE_MS, freshState, ownNotes, stateFrom, type PluginState } from '../../integrations/super-productivity/src/core';
import { FakeFiles, FakePluginApi, FakeUi, feedItem, feedOf, INSTANCE } from '../support/FakePluginApi';

const EPOCH = 'k3Jd9aQe';
const T0 = Date.parse('2027-07-01T08:00:00Z');

describe('the Super Productivity plugin core (§10.4, §10.6)', () => {
    let api: FakePluginApi;
    let files: FakeFiles;
    let ui: FakeUi;
    let state: PluginState;
    let bridge: Bridge;

    const step = feedItem('step:01J9W3AAAAAAAAAAAAAAAAAAAA');

    beforeEach(() => {
        api = new FakePluginApi();
        files = new FakeFiles();
        ui = new FakeUi();
        state = freshState(EPOCH);
        bridge = new Bridge(api, files, ui, state, COPY.en, { sp: '17.1.7' });
    });

    const taskOf = (id: string) => {
        const mapped = state.items[id];
        if (mapped === undefined) {
            throw new Error(`${id} is not mapped`);
        }
        return api.task(mapped.task);
    };

    it('creates the Injust project and tags, then each task as a placeholder updated at once, so short syntax never parses a title', async () => {
        api.todayContext = true;
        const tricky = feedItem('step:01J9W4AAAAAAAAAAAAAAAAAAAA', { title: 'Mix #2 +1 @home 2h https://x', due: '2027-07-09' });
        files.setFeed(feedOf({ open: [step, tricky] }));
        expect((await bridge.cycle(T0)).state).toBe('ok');
        expect(api.projects).toEqual([{ id: expect.any(String) as string, title: 'Injust' }]);
        expect(api.tags.map((tag) => tag.title)).toEqual(['Untitled EP']);
        const task = taskOf(tricky.id);
        expect(task.title).toBe('Mix #2 +1 @home 2h https://x');
        expect(task.dueDay).toBe('2027-07-09');
        expect(task.notes).toBe(`---\n${tricky.block}\n<!-- injust:${tricky.id} -->`);
        expect(api.callsOf('addTask')[0]).toEqual([{ title: 'Injust', projectId: state.projectId, tagIds: [state.tags['Untitled EP']] }]);
        for (const [, changes] of api.callsOf('updateTask') as [string, Record<string, unknown>][]) {
            expect(Object.keys(changes).length).toBeGreaterThan(1);
        }
    });

    it('creates only what is due within the horizon, overdue, or an undated studio stage when studio stages are on', async () => {
        const far = feedItem('step:01J9W5AAAAAAAAAAAAAAAAAAAA', { due: '2027-08-20' });
        const overdue = feedItem('step:01J9W6AAAAAAAAAAAAAAAAAAAA', { due: '2027-06-20' });
        const studio = feedItem('stage:01J7KDAAAAAAAAAAAAAAAAAAAA', { due: null, tags: ['Studio'] });
        files.setFeed(feedOf({ open: [far, overdue, studio] }));
        await bridge.cycle(T0);
        expect(Object.keys(state.items).sort()).toEqual([overdue.id, studio.id].sort());
        state.settings.horizonDays = null;
        state.settings.studio = false;
        await bridge.cycle(T0 + 1000);
        expect(Object.keys(state.items)).toContain(far.id);
    });

    it('retitles a task when its rev changes and keeps notes Louis wrote above the block', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        const task = taskOf(step.id);
        task.notes = `Bring the 7-string.\n\n${task.notes ?? ''}`;
        files.setFeed(feedOf({ seq: 2, open: [{ ...step, rev: 'r2', title: 'Photo shoot done', block: 'New block.' }] }));
        await bridge.cycle(T0 + 1000);
        expect(task.title).toBe('Photo shoot done');
        expect(task.notes).toBe(`Bring the 7-string.\n\n---\nNew block.\n<!-- injust:${step.id} -->`);
        expect(ownNotes(task.notes)).toBe('Bring the 7-string.');
    });

    it('follows a moved deadline, but keeps the day of a task Louis re-planned or timed in Super Productivity (T10)', async () => {
        const other = feedItem('step:01J9W7AAAAAAAAAAAAAAAAAAAA');
        const timed = feedItem('step:01J9W8AAAAAAAAAAAAAAAAAAAA');
        files.setFeed(feedOf({ open: [step, other, timed] }));
        await bridge.cycle(T0);
        api.replan(taskOf(other.id).id, '2027-07-03');
        api.time(taskOf(timed.id).id, T0 + 3_600_000);
        const moved = { due: '2027-07-12', rev: 'r2', block: 'Moved.' };
        files.setFeed(
            feedOf({
                seq: 2,
                open: [
                    { ...step, ...moved },
                    { ...other, ...moved },
                    { ...timed, ...moved },
                ],
            }),
        );
        await bridge.cycle(T0 + 1000);
        expect(taskOf(step.id).dueDay).toBe('2027-07-12');
        expect(taskOf(other.id).dueDay).toBe('2027-07-03');
        expect(taskOf(other.id).notes).toContain('Moved.');
        expect(taskOf(timed.id).dueWithTime).toBe(T0 + 3_600_000);
    });

    it('journals a tick in Super Productivity with its time, once', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        api.tick(taskOf(step.id).id, T0 + 5000);
        await bridge.cycle(T0 + 6000);
        await bridge.cycle(T0 + 7000);
        expect(files.journal()?.events).toEqual([
            { seq: 1, instance: INSTANCE, item: step.id, type: 'done', at: new Date(T0 + 5000).toISOString() },
        ]);
        expect(files.journal()).toMatchObject({ format: 'injust-releases/sp-journal', version: 1, epoch: EPOCH, sp: '17.1.7' });
    });

    it('drops acknowledged events, and reopens with its day restored a tick Injust acknowledged but kept open (reopened or refused there)', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        api.tick(taskOf(step.id).id);
        await bridge.cycle(T0 + 1000);
        files.setFeed(
            feedOf({
                seq: 2,
                epoch: EPOCH,
                appliedThrough: 1,
                open: [step],
                refused: [{ event: 1, item: step.id, reason: { type: 'stage.lyrics_done_before_melody', params: {} } }],
            }),
        );
        await bridge.cycle(T0 + 2000);
        expect(files.journal()?.events).toEqual([]);
        expect(taskOf(step.id)).toMatchObject({ isDone: false, dueDay: '2027-07-05' });
        expect(ui.snacks).toEqual([`Injust Release didn’t apply “${step.title}”. See Injust Release’s Settings.`]);
        await bridge.cycle(T0 + 3000);
        expect(ui.snacks).toHaveLength(1);
    });

    it('closes a task Injust closed, and journals reopened when Louis unticks it afterwards', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        files.setFeed(feedOf({ seq: 2, closed: [{ id: step.id, status: 'done', at: '2027-07-01T08:30:00.000Z' }] }));
        await bridge.cycle(T0 + 1000);
        expect(taskOf(step.id).isDone).toBe(true);
        api.untick(taskOf(step.id).id, T0 + 9000);
        await bridge.cycle(T0 + 10_000);
        expect(files.journal()?.events.map((event) => [event.type, event.at])).toEqual([['reopened', new Date(T0 + 9000).toISOString()]]);
    });

    it('ticks a task again when Injust refuses the reopen because it closed it later (T7)', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        files.setFeed(feedOf({ seq: 2, closed: [{ id: step.id, status: 'done', at: '2027-07-01T08:30:00.000Z' }] }));
        await bridge.cycle(T0 + 1000);
        api.untick(taskOf(step.id).id);
        await bridge.cycle(T0 + 2000);
        files.setFeed(
            feedOf({
                seq: 3,
                epoch: EPOCH,
                appliedThrough: 1,
                closed: [{ id: step.id, status: 'done', at: '2027-07-01T08:30:00.000Z' }],
                refused: [{ event: 1, item: step.id, reason: { type: 'tasks.closed_later_in_injust', params: {} } }],
            }),
        );
        await bridge.cycle(T0 + 3000);
        expect(taskOf(step.id).isDone).toBe(true);
        expect(ui.snacks).toHaveLength(1);
    });

    it('done on both sides is a no-op', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        api.tick(taskOf(step.id).id);
        files.setFeed(feedOf({ seq: 2, closed: [{ id: step.id, status: 'done', at: '2027-07-01T08:30:00.000Z' }] }));
        await bridge.cycle(T0 + 1000);
        expect(files.journal()?.events ?? []).toEqual([]);
        expect(api.callsOf('updateTask').filter(([, changes]) => (changes as { isDone?: boolean }).isDone !== undefined)).toEqual([]);
    });

    it('retires an item Injust removed: deleted when untouched, kept and listed otherwise; a skipped one too', async () => {
        const touched = feedItem('step:01J9W9AAAAAAAAAAAAAAAAAAAA');
        const skipped = feedItem('post:r:2027-07-03', { tags: ['Posts'] });
        files.setFeed(feedOf({ open: [step, touched, skipped] }));
        await bridge.cycle(T0);
        const untouchedId = taskOf(step.id).id;
        const touchedTask = taskOf(touched.id);
        touchedTask.timeSpent = 1_800_000;
        const skippedId = taskOf(skipped.id).id;
        files.setFeed(feedOf({ seq: 2, closed: [{ id: skipped.id, status: 'skipped', at: '2027-07-01T09:00:00.000Z' }] }));
        await bridge.cycle(T0 + 1000);
        expect(api.tasks.has(untouchedId)).toBe(false);
        expect(api.tasks.has(skippedId)).toBe(false);
        expect(api.tasks.has(touchedTask.id)).toBe(true);
        expect(state.kept).toEqual([{ item: touched.id, task: touchedTask.id, title: touched.title }]);
        expect(state.items).toEqual({});
    });

    it('asks after the grace period when a task is deleted in Super Productivity: Skip in Injust journals skipped', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        const id = taskOf(step.id).id;
        api.remove(id);
        bridge.noteDeleted(id, T0 + 1000);
        await bridge.cycle(T0 + 2000);
        expect(ui.asked).toEqual([]);
        ui.answers = [true];
        await bridge.cycle(T0 + 1000 + DELETE_GRACE_MS);
        expect(ui.asked).toEqual([step.title]);
        expect(files.journal()?.events.map((event) => [event.item, event.type])).toEqual([[step.id, 'skipped']]);
        await bridge.cycle(T0 + 20_000);
        expect(api.byNote(step.id)).toBeUndefined();
    });

    it('Only remove it here dismisses the item until it leaves the open list; an Undo within the grace period changes nothing', async () => {
        const undone = feedItem('step:01J9WAAAAAAAAAAAAAAAAAAAAA');
        files.setFeed(feedOf({ open: [step, undone] }));
        await bridge.cycle(T0);
        const id = taskOf(step.id).id;
        const undoneTask = { ...taskOf(undone.id) };
        api.remove(id);
        api.remove(undoneTask.id);
        await bridge.cycle(T0 + 1000);
        api.tasks.set(undoneTask.id, undoneTask);
        ui.answers = [false];
        await bridge.cycle(T0 + 1000 + DELETE_GRACE_MS);
        expect(ui.asked).toEqual([step.title]);
        expect(files.journal()?.events ?? []).toEqual([]);
        expect(state.dismissed).toEqual([step.id]);
        expect(state.items[undone.id]?.task).toBe(undoneTask.id);
        await bridge.cycle(T0 + 30_000);
        expect(api.byNote(step.id)).toBeUndefined();
        files.setFeed(feedOf({ seq: 2, open: [undone] }));
        await bridge.cycle(T0 + 40_000);
        expect(state.dismissed).toEqual([]);
    });

    it('never takes a task archived by Finish day for a deletion', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        const id = taskOf(step.id).id;
        api.tick(id);
        api.finishDay(id);
        await bridge.cycle(T0 + 1000);
        await bridge.cycle(T0 + 20_000);
        expect(ui.asked).toEqual([]);
        expect(files.journal()?.events.map((event) => event.type)).toEqual(['done']);
    });

    it('relinks tasks through their markers after a reinstall, without duplicates', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        const id = taskOf(step.id).id;
        const reinstalled = freshState('newEpoch');
        reinstalled.projectId = state.projectId;
        const again = new Bridge(api, files, ui, reinstalled, COPY.en, { sp: '17.1.7' });
        files.setFeed(feedOf({ seq: 2, open: [{ ...step, rev: 'r2' }] }));
        await again.cycle(T0 + 1000);
        expect(reinstalled.items[step.id]?.task).toBe(id);
        expect(api.tasks.size).toBe(1);
        expect(files.journal()?.epoch).toBe('newEpoch');
    });

    it('adopts a new instance: drops the old one’s pending events and retires what the new feed lacks', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        api.tick(taskOf(step.id).id);
        await bridge.cycle(T0 + 1000);
        expect(files.journal()?.events).toHaveLength(1);
        files.setFeed(feedOf({ instance: '01JB0000000000000000000000', seq: 1 }));
        await bridge.cycle(T0 + 2000);
        expect(state.instance).toBe('01JB0000000000000000000000');
        expect(files.journal()?.events).toEqual([]);
        expect(state.items).toEqual({});
    });

    it('stops on a paused file or an unknown major version, without touching any task', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        const before = api.calls.length;
        files.setFeed(feedOf({ seq: 2, state: 'paused' }));
        expect((await bridge.cycle(T0 + 1000)).state).toBe('paused');
        files.setFeed(feedOf({ seq: 3, version: 2 }));
        expect((await bridge.cycle(T0 + 2000)).state).toBe('update_plugin');
        files.setFeed('{ not json');
        expect((await bridge.cycle(T0 + 3000)).state).toBe('unreadable');
        expect(api.calls.slice(before).filter((call) => call.method !== 'getTasks')).toEqual([]);
        expect(api.tasks.size).toBe(1);
    });

    it('pauses when the Injust project was deleted, and never recreates it silently', async () => {
        files.setFeed(feedOf({ open: [step] }));
        await bridge.cycle(T0);
        api.removeProject(state.projectId ?? '');
        expect((await bridge.cycle(T0 + 1000)).state).toBe('project_deleted');
        expect(api.projects).toEqual([]);
        await bridge.useProject(null);
        expect((await bridge.cycle(T0 + 2000)).state).toBe('ok');
        expect(api.projects).toHaveLength(1);
        await bridge.cycle(T0 + 2000 + DELETE_GRACE_MS);
        expect(ui.asked).toEqual([]);
        expect(taskOf(step.id).projectId).toBe(state.projectId);
    });

    it('moves to the project Louis picks: tasks left in the old one are retired and created again, so deleting the old project asks nothing', async () => {
        const touched = feedItem('step:01J9WBAAAAAAAAAAAAAAAAAAAA');
        const dismissed = feedItem('step:01J9WCAAAAAAAAAAAAAAAAAAAA');
        files.setFeed(feedOf({ open: [step, touched, dismissed] }));
        await bridge.cycle(T0);
        const old = state.projectId ?? '';
        taskOf(touched.id).notes = `Mine.\n\n${taskOf(touched.id).notes ?? ''}`;
        api.remove(taskOf(dismissed.id).id);
        await bridge.cycle(T0 + 1000);
        await bridge.cycle(T0 + 1000 + DELETE_GRACE_MS);
        expect(state.dismissed).toEqual([dismissed.id]);
        const picked = await api.addProject({ title: 'Music' });
        await bridge.useProject(picked);
        await bridge.cycle(T0 + 30_000);
        for (const item of [step, touched, dismissed]) {
            expect(taskOf(item.id).projectId).toBe(picked);
        }
        expect(state.kept.map((kept) => kept.item)).toEqual([touched.id]);
        api.removeProject(old);
        await bridge.cycle(T0 + 40_000);
        await bridge.cycle(T0 + 40_000 + DELETE_GRACE_MS);
        expect(ui.asked).toEqual([dismissed.title]);
        expect(state.kept).toEqual([]);
        expect(Object.keys(state.items).sort()).toEqual([step.id, touched.id, dismissed.id].sort());
    });

    it('writes feedSeen as the heartbeat when it reads a new file', async () => {
        files.setFeed(feedOf({ seq: 7 }));
        await bridge.cycle(T0);
        expect(files.journal()?.feedSeen).toEqual({ instance: INSTANCE, seq: 7, at: new Date(T0).toISOString() });
        const writes = files.writes;
        await bridge.cycle(T0 + 60_000);
        expect(files.writes).toBe(writes);
    });

    it('reads its stored state back and starts a fresh one with a new epoch when it is missing or broken', () => {
        expect(stateFrom(JSON.stringify(state), () => 'other').epoch).toBe(EPOCH);
        expect(stateFrom(null, () => 'fresh').epoch).toBe('fresh');
        expect(stateFrom('{', () => 'fresh').epoch).toBe('fresh');
    });

    it('says when Injust has not written its file yet', async () => {
        expect((await bridge.cycle(T0)).state).toBe('no_feed');
        expect(files.journalText).toBeNull();
    });
});

describe('the plugin copy', () => {
    it('has the same keys in English and French and no empty string', () => {
        expect(Object.keys(COPY.fr).sort()).toEqual(Object.keys(COPY.en).sort());
        for (const copy of [COPY.en, COPY.fr]) {
            expect(Object.values<string>({ ...copy }).every((text) => text.trim() !== '')).toBe(true);
        }
    });
});
