import { describe, expect, it } from 'vitest';
import { JOURNAL_EVERY_MS, PUBLISH_QUIET_MS, TaskSharingScheduler } from '../../../../src/main/Tasks/Application/TaskSharingScheduler';
import { Day } from '../../../../src/main/Shared/Domain/Day';
import { FrozenClock } from '../../../support/FrozenClock';

describe('TaskSharingScheduler (T4, T5)', () => {
    it('publishes 2 s after the last change, only while sharing is on', () => {
        let enabled = false;
        const clock = new FrozenClock();
        const scheduler = new TaskSharingScheduler(() => enabled);
        scheduler.noteChange(clock.now());
        expect(scheduler.publishDue(clock.now().plusMs(PUBLISH_QUIET_MS))).toBe(false);
        enabled = true;
        expect(scheduler.publishDue(clock.now().plusMs(PUBLISH_QUIET_MS - 1))).toBe(false);
        clock.advance(1500);
        scheduler.noteChange(clock.now());
        expect(scheduler.publishDue(clock.now().plusMs(PUBLISH_QUIET_MS - 1))).toBe(false);
        expect(scheduler.publishDue(clock.now().plusMs(PUBLISH_QUIET_MS))).toBe(true);
        scheduler.published(clock.now().plusMs(PUBLISH_QUIET_MS));
        expect(scheduler.pending()).toBe(false);
    });

    it('publishes at once when asked, at start and when the day changes', () => {
        const clock = new FrozenClock();
        const scheduler = new TaskSharingScheduler(() => true);
        expect(scheduler.dayChanged(Day.of('2027-07-01'))).toBe(false);
        expect(scheduler.publishDue(clock.now())).toBe(false);
        expect(scheduler.dayChanged(Day.of('2027-07-01'))).toBe(false);
        expect(scheduler.dayChanged(Day.of('2027-07-02'))).toBe(true);
        expect(scheduler.publishDue(clock.now())).toBe(true);
        scheduler.published(clock.now());
        scheduler.request();
        expect(scheduler.publishDue(clock.now())).toBe(true);
    });

    it('reads the journal every 30 s', () => {
        const clock = new FrozenClock();
        const scheduler = new TaskSharingScheduler(() => true);
        expect(scheduler.journalDue(clock.now())).toBe(true);
        scheduler.journalRead(clock.now());
        expect(scheduler.journalDue(clock.now().plusMs(JOURNAL_EVERY_MS - 1))).toBe(false);
        expect(scheduler.journalDue(clock.now().plusMs(JOURNAL_EVERY_MS))).toBe(true);
    });
});
