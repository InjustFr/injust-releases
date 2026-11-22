import { describe, expect, it } from 'vitest';
import { PostKey } from '../../../../src/main/Domain/Publishing/PostKey';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { idOf } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { EventResolution } from '../../../../src/main/Domain/Tasks/EventResolution';
import { ClosedLaterInInjust } from '../../../../src/main/Domain/Tasks/Exception/ClosedLaterInInjust';
import { JournalEvents, type JournalEvent } from '../../../../src/main/Domain/Tasks/JournalEvent';
import { TaskItemId, TaskItemKind } from '../../../../src/main/Domain/Tasks/TaskItemId';
import { REFUSALS_KEPT, TaskSharing } from '../../../../src/main/Domain/Tasks/TaskSharing';

const STEP = '01J9W3Q6M8N0P2R4T6V8X0Z2BC';
const NOW = Instant.of('2027-07-01T10:00:00Z');

const event = (type: JournalEvent['type'], at: string, seq = 1): JournalEvent => {
    const parsed = JournalEvents.parse({ seq, instance: 'I'.repeat(26), item: `step:${STEP}`, type, at });
    if (parsed === null) {
        throw new Error('bad event');
    }
    return parsed;
};

describe('TaskItemId (T3)', () => {
    it('formats and parses step, stage and post ids', () => {
        expect(TaskItemId.step(idOf<'PlanStep'>(STEP)).toString()).toBe(`step:${STEP}`);
        expect(TaskItemId.parse(`stage:${STEP}`)?.kind()).toBe(TaskItemKind.Stage);
        const rhythm = TaskItemId.parse('post:r:2027-07-03');
        expect(rhythm?.toString()).toBe('post:r:2027-07-03');
        expect(rhythm?.ref.kind === TaskItemKind.Post && rhythm.ref.key.equals(PostKey.rhythm(Day.of('2027-07-03')))).toBe(true);
        expect(TaskItemId.parse(`post:w:${STEP}:0:2`)?.toString()).toBe(`post:w:${STEP}:0:2`);
        expect(TaskItemId.parse(`post:${STEP}`)?.kind()).toBe(TaskItemKind.Post);
    });

    it('refuses what is not an item id, and never shares a posting step as a post', () => {
        for (const raw of ['', 'step:', 'step:nope', 'song:' + STEP, `post:s:${STEP}`, 'post:r:2027-13-40', STEP]) {
            expect(TaskItemId.parse(raw), raw).toBeNull();
        }
        expect(() => TaskItemId.post(PostKey.step(idOf<'PlanStep'>(STEP)))).toThrow(RangeError);
    });

    it('shares the shoot and the cut of a video as their own items, sent as posts', () => {
        const cut = TaskItemId.parse('cut:r:2027-07-03');
        expect([cut?.toString(), cut?.kind(), cut?.wireKind()]).toEqual(['cut:r:2027-07-03', TaskItemKind.Cut, TaskItemKind.Post]);
        const shoot = TaskItemId.shoot(PostKey.rhythm(Day.of('2027-07-03')));
        expect([shoot.toString(), TaskItemId.parse(shoot.toString())?.kind(), shoot.wireKind()]).toEqual([
            'shoot:r:2027-07-03',
            TaskItemKind.Shoot,
            TaskItemKind.Post,
        ]);
        expect(TaskItemId.parse(`cut:s:${STEP}`)?.toString()).toBe(`cut:s:${STEP}`);
        expect(TaskItemId.shoot(PostKey.step(idOf<'PlanStep'>(STEP))).toString()).toBe(`shoot:s:${STEP}`);
        expect(TaskItemId.parse(`post:s:${STEP}`)).toBeNull();
    });
});

describe('journal events (T5, T6)', () => {
    it('parses a well-formed event and orders events by seq', () => {
        const events = [event('done', '2027-07-01T08:00:00Z', 3), event('skipped', '2027-07-01T08:00:00Z', 1)];
        expect(JournalEvents.inOrder(events).map((candidate) => candidate.seq)).toEqual([1, 3]);
    });

    it('ignores malformed events', () => {
        for (const raw of [null, [], { seq: 0 }, { seq: 1.5, instance: 'x', item: 'x', type: 'done', at: '2027-07-01T08:00:00Z' }]) {
            expect(JournalEvents.parse(raw)).toBeNull();
        }
        expect(JournalEvents.parse({ seq: 1, instance: 'x', item: 'x', type: 'deleted', at: '2027-07-01T08:00:00Z' })).toBeNull();
        expect(JournalEvents.parse({ seq: 1, instance: 'x', item: 'x', type: 'done', at: 'yesterday' })).toBeNull();
        expect(JournalEvents.parse({ seq: 1, instance: 'x', item: 'nope', type: 'done', at: '2027-07-01T08:00:00Z' })?.item).toBeNull();
    });
});

describe('EventResolution (T7)', () => {
    const open = { status: WorkStatus.Todo, completedAt: null };
    const closedAt = (at: string) => ({ status: WorkStatus.Done, completedAt: Instant.of(at) });

    it('closes an open item as done or skipped at the event time, capped at now', () => {
        expect(EventResolution.resolve(event('done', '2027-07-01T08:00:00Z'), open, NOW)).toEqual({
            type: 'set',
            status: WorkStatus.Done,
            at: Instant.of('2027-07-01T08:00:00Z'),
        });
        expect(EventResolution.resolve(event('skipped', '2027-07-02T08:00:00Z'), open, NOW)).toEqual({
            type: 'set',
            status: WorkStatus.Skipped,
            at: NOW,
        });
    });

    it('reopens a closed item only when the event is later than its completion', () => {
        expect(EventResolution.resolve(event('reopened', '2027-07-01T09:00:00Z'), closedAt('2027-07-01T08:00:00Z'), NOW)).toMatchObject({
            type: 'set',
            status: WorkStatus.Todo,
        });
        const refused = EventResolution.resolve(event('reopened', '2027-07-01T07:00:00Z'), closedAt('2027-07-01T08:00:00Z'), NOW);
        expect(refused.type === 'refuse' && refused.error instanceof ClosedLaterInInjust).toBe(true);
    });

    it('changes nothing for an item already in that state, unknown or removed', () => {
        expect(EventResolution.resolve(event('done', '2027-07-01T08:00:00Z'), closedAt('2027-06-01T08:00:00Z'), NOW)).toEqual({
            type: 'none',
        });
        expect(EventResolution.resolve(event('skipped', '2027-07-01T08:00:00Z'), closedAt('2027-06-01T08:00:00Z'), NOW)).toEqual({
            type: 'none',
        });
        expect(EventResolution.resolve(event('reopened', '2027-07-01T08:00:00Z'), open, NOW)).toEqual({ type: 'none' });
        expect(EventResolution.resolve(event('done', '2027-07-01T08:00:00Z'), null, NOW)).toEqual({ type: 'none' });
    });
});

describe('TaskSharing (T1, T6, T8, T11)', () => {
    it('starts off with its own instance and counts feed writes', () => {
        const sharing = TaskSharing.create('01JA2Z5Q6M8N0P2R4T6V8X0Z2B');
        expect(sharing.isEnabled()).toBe(false);
        sharing.enable();
        expect(sharing.nextSeq()).toBe(1);
        sharing.published(1, NOW);
        sharing.failed('tasks.feed_unwritable', NOW);
        expect(sharing.lastError()).toBe('tasks.feed_unwritable');
        sharing.published(2, NOW);
        expect([sharing.feedSeq(), sharing.lastError()]).toEqual([2, null]);
        expect(() => TaskSharing.create('short')).toThrow(RangeError);
    });

    it('counts applied events per epoch and restarts the count with a new epoch', () => {
        const sharing = TaskSharing.create('01JA2Z5Q6M8N0P2R4T6V8X0Z2B');
        sharing.applied('epochA', 4);
        expect(sharing.expects('epochA')).toBe(4);
        expect(sharing.expects('epochB')).toBe(0);
        sharing.applied('epochB', 1);
        expect([sharing.journalEpoch(), sharing.appliedThrough()]).toEqual(['epochB', 1]);
    });

    it('keeps the last 20 refusals', () => {
        const sharing = TaskSharing.create('01JA2Z5Q6M8N0P2R4T6V8X0Z2B');
        for (let seq = 1; seq <= REFUSALS_KEPT + 5; seq += 1) {
            sharing.refuse({ epoch: 'e', event: seq, at: NOW.toString(), item: 'x', title: 'x', type: 'k', params: {} });
        }
        expect(sharing.refusals().map((refusal) => refusal.event)).toEqual(Array.from({ length: REFUSALS_KEPT }, (_, at) => at + 6));
    });
});
