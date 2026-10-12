import { describe, expect, it } from 'vitest';
import type { TaskSharingView } from '../../../contract/views';
import { taskStatusLines } from './taskStatus';

const KNOWN = ['errors.tasks.feed_unwritable', 'errors.stage.lyrics_before_melody', 'errors.shared.unexpected'];

const translator = {
    te: (key: string) => KNOWN.includes(key),
    t: (key: string, params?: Record<string, unknown>) => (params === undefined ? key : `${key}${JSON.stringify(params)}`),
    day: (iso: string) => iso,
};

const clock = { when: (at: string) => `when(${at})`, day: (at: string) => `day(${at})`, time: (at: string) => `time(${at})` };

const view = (overrides: Partial<TaskSharingView> = {}): TaskSharingView => ({
    enabled: true,
    target: 'super_productivity',
    mossydewUrl: null,
    tokenStored: false,
    pluginAvailable: true,
    feedFile: '~/Library/Application Support/Injust Release/super-productivity/tasks.json',
    lastFeedAt: '2027-07-01T07:00:00.000Z',
    lastSeenAt: null,
    lastAppliedAt: null,
    lastAppliedCount: 0,
    refusals: [],
    lastError: null,
    journalIssue: null,
    ...overrides,
});

describe('task sharing status in Settings (T8, §11.8)', () => {
    it('says nothing while sharing is off, unless the last write failed', () => {
        expect(taskStatusLines(view({ enabled: false }), translator, clock)).toEqual([]);
        const failed = taskStatusLines(view({ enabled: false, lastError: 'tasks.feed_unwritable' }), translator, clock);
        expect(failed).toEqual([
            {
                text: 'taskSharing.failed{"day":"day(2027-07-01T07:00:00.000Z)","time":"time(2027-07-01T07:00:00.000Z)","reason":"errors.tasks.feed_unwritable"}',
                tone: 'failed',
                showFolder: true,
            },
        ]);
    });

    it('shows the heartbeat, the last changes applied and every refusal with its translated reason', () => {
        const lines = taskStatusLines(
            view({
                lastSeenAt: '2027-07-01T07:05:00.000Z',
                lastAppliedAt: '2027-07-01T07:14:00.000Z',
                lastAppliedCount: 2,
                journalIssue: 'other_instance',
                refusals: [
                    {
                        at: '2027-07-01T07:14:00.000Z',
                        title: 'Lyrics: Song 5',
                        error: { type: 'stage.lyrics_before_melody', params: {}, violations: [] },
                    },
                ],
            }),
            translator,
            clock,
        );
        expect(lines.map((line) => [line.text, line.tone])).toEqual([
            ['taskSharing.seen{"when":"when(2027-07-01T07:05:00.000Z)"}', 'meta'],
            ['taskSharing.journal.other_instance', 'ink'],
            ['taskSharing.applied{"n":2,"when":"when(2027-07-01T07:14:00.000Z)","count":2}', 'meta'],
            ['taskSharing.refused{"task":"Lyrics: Song 5","reason":"errors.stage.lyrics_before_melody{}"}', 'ink'],
        ]);
        expect(taskStatusLines(view(), translator, clock)[0]?.text).toBe('taskSharing.never');
    });

    it('speaks of MossyDew on its target, without the data folder button', () => {
        const lines = taskStatusLines(
            view({
                target: 'mossydew',
                lastError: 'tasks.mossydew_token_refused',
                lastSeenAt: '2027-07-01T07:05:00.000Z',
                journalIssue: 'token_refused',
            }),
            { ...translator, te: () => true },
            clock,
        );
        expect(lines.map((line) => [line.text, line.showFolder])).toEqual([
            [
                'taskSharing.mossydew.failed{"day":"day(2027-07-01T07:00:00.000Z)","time":"time(2027-07-01T07:00:00.000Z)","reason":"errors.tasks.mossydew_token_refused"}',
                false,
            ],
            ['taskSharing.mossydew.seen{"when":"when(2027-07-01T07:05:00.000Z)"}', false],
            ['taskSharing.mossydew.journal.token_refused', false],
        ]);
    });
});
