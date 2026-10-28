import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PublishingPlanner } from '../../../../src/main/Domain/Publishing/PublishingPlanner';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { buildWorld, type WorldOptions } from '../../../support/PublishingWorld';

type Row = [string, string, string, string | null];

const GOLDEN = JSON.parse(readFileSync(join(import.meta.dirname, 'golden', 'scenarios.json'), 'utf8')) as Record<string, Row[]>;

function rows(options: WorldOptions): Row[] {
    const world = buildWorld(options);
    return PublishingPlanner.plan(world.input).posts.map((post) => [
        post.day.toString(),
        world.name(post.key.toString()),
        world.songName(post.songId),
        post.kind,
    ]);
}

const golden = (name: string): Row[] => GOLDEN[name] ?? [];

const REHEARSAL = {
    name: 'REC1',
    slot: { release: 'EP' as const, offset: 0 as const, n: 2 },
    day: '2027-09-17',
    song: 'NGE' as const,
    kind: 'performance' as const,
    status: WorkStatus.Todo,
    notes: 'Film at the rehearsal room',
};

const MOVED_SINGLE_STEPS = {
    LS: {
        video_shoot: { status: WorkStatus.Done, on: '2027-06-26' },
        photo_shoot: { status: WorkStatus.Done, on: '2027-06-26' },
        cover_reveal: { status: WorkStatus.Done, on: '2027-07-09' },
        presave_live: { status: WorkStatus.Done, on: '2027-07-09' },
        snippet_posted: { status: WorkStatus.Done, on: '2027-07-23' },
    },
};

const COUNTDOWN_OUT = {
    name: 'REC',
    slot: { release: 'LS' as const, offset: -1 as const, n: 0 },
    day: '2027-07-29',
    song: 'LSFU' as const,
    kind: 'countdown' as const,
    status: WorkStatus.Done,
};

describe('PublishingPlanner reproduces the reference model (spec §7, planner.py)', () => {
    it('§7.1 one EP and its single, overlapping with another single', () => {
        expect(rows({ until: '2027-09-26' })).toEqual(golden('s1'));
    });

    it('§7.2 Louis stops two songs on Mon 16 Aug 2027', () => {
        const base = { today: '2027-08-16', until: '2027-09-05', shot: true };
        expect(rows(base)).toEqual(golden('s2_before'));
        expect(
            rows({
                ...base,
                marks: [
                    { song: 'LSFU', day: '2027-08-16', mark: 'stop' },
                    { song: 'DM', day: '2027-08-16', mark: 'stop' },
                ],
            }),
        ).toEqual(golden('s2_after'));
    });

    it('§7.3 the EP moves from Fri 17 Sep to Fri 24 Sep with a note on its evening post', () => {
        expect(rows({ until: '2027-10-03', records: [REHEARSAL] })).toEqual(golden('s3_before'));
        expect(rows({ until: '2027-10-03', epD: '2027-09-24', records: [REHEARSAL] })).toEqual(golden('s3_after'));
    });

    it('§7.5 the single moves after its first videos are out', () => {
        const base = { today: '2027-07-29', until: '2027-09-01', steps: MOVED_SINGLE_STEPS, records: [COUNTDOWN_OUT], shot: false };
        expect(rows({ ...base, lsD: '2027-07-30' })).toEqual(golden('s4_before'));
        expect(rows({ ...base, lsD: '2027-08-06' })).toEqual(golden('s4_after'));
    });
});
