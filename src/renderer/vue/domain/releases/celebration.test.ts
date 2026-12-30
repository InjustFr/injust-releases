import { describe, expect, it } from 'vitest';
import type { PlanStepView, ReleaseDetailView, TrackView } from '../../../../contract/views';
import { songSummary } from '../../testing/fixtures';
import { celebrationCopy } from './celebration';

const step = (id: string, deadline: string, over: Partial<PlanStepView> = {}): PlanStepView => ({
    id,
    templateKey: id,
    title: null,
    notes: null,
    phase: 'promotion',
    offsetDays: 0,
    deadline,
    pinnedOn: null,
    templateOffsetDays: 0,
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
    ...over,
});

const track = (position: number): TrackView => ({
    position,
    song: songSummary({ id: `song-${String(position)}` }),
    single: null,
    finalMaster: null,
});

const release = (
    over: Partial<Pick<ReleaseDetailView, 'type' | 'tracks' | 'durationSeconds' | 'durationsKnown' | 'releaseOn' | 'plan'>> = {},
) => ({
    type: 'ep' as const,
    tracks: [1, 2, 3, 4, 5].map(track),
    durationSeconds: 1264,
    durationsKnown: true,
    releaseOn: '2027-09-17',
    plan: {
        steps: [
            step('release_day', '2027-09-17', { status: 'done' }),
            step('comments_answered', '2027-09-19'),
            step('review', '2027-10-15'),
        ],
    } as ReleaseDetailView['plan'],
    ...over,
});

describe('release-day copy (R8, §10.29)', () => {
    it('says the EP is out today, with its songs, length and next step', () => {
        expect(celebrationCopy(release(), '2027-09-17')).toEqual({
            later: false,
            day: '2027-09-17',
            summary: { kind: 'timed', n: 5, minutes: 21 },
            next: { step: expect.objectContaining({ id: 'comments_answered' }) as PlanStepView, day: '2027-09-19' },
        });
    });

    it('says when it came out for a release opened later, and counts songs without a total length', () => {
        const copy = celebrationCopy(release({ durationsKnown: false, durationSeconds: null }), '2027-09-20');
        expect([copy?.later, copy?.summary, copy?.next?.step.id]).toEqual([true, { kind: 'count', n: 5 }, 'review']);
    });

    it('gives no summary for a single, and no next step once every step is closed', () => {
        const single = release({
            type: 'single',
            tracks: [track(1)],
            plan: {
                steps: [step('release_day', '2027-09-17', { status: 'done' }), step('review', '2027-10-15', { status: 'skipped' })],
            } as ReleaseDetailView['plan'],
        });
        expect(celebrationCopy(single, '2027-09-17')).toMatchObject({ summary: null, next: null });
        expect(celebrationCopy(release({ releaseOn: null }), '2027-09-17')).toBeNull();
    });
});
