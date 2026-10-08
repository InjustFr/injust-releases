import { describe, expect, it } from 'vitest';
import { Gates } from '../../../../src/main/Domain/Planning/Gate';
import { GateEvaluator } from '../../../../src/main/Domain/Planning/GateEvaluator';
import { NOW, idOfStage, newSong, setStage } from '../../../support/SongFixtures';
import { TODAY, newRelease, planOf, singleOf, stepOf, withStep } from '../../../support/ReleaseFixtures';

describe('GateEvaluator', () => {
    it('X1 satisfies a stage gate when every song has the stage done or skipped', () => {
        const [a, b] = [newSong('A'), newSong('B')];
        const gate = Gates.stage('mixing');
        expect(GateEvaluator.evaluate(gate, { songs: [], singles: [], today: TODAY }).satisfied).toBe(false);
        setStage(a, 'mixing', 'done');
        expect(GateEvaluator.evaluate(gate, { songs: [a, b], singles: [], today: TODAY })).toMatchObject({
            kind: 'stage',
            stage: 'mixing',
            satisfied: false,
            songs: [
                { song: a, status: 'done' },
                { song: b, status: 'todo' },
            ],
        });
        setStage(b, 'mixing', 'skipped');
        expect(GateEvaluator.evaluate(gate, { songs: [a, b], singles: [], today: TODAY }).satisfied).toBe(true);
    });

    it('X1 counts a song without that stage as satisfied', () => {
        const song = newSong();
        song.removeStage(idOfStage(song, 'mastering'), NOW);
        expect(GateEvaluator.evaluate(Gates.stage('mastering'), { songs: [song], singles: [], today: TODAY })).toMatchObject({
            satisfied: true,
            songs: [{ song, status: null }],
        });
    });

    it('X4 satisfies a single slot when enough singles are out, and names the scheduled single filling it', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const out = singleOf(ep, 'Sick Of Me', '2026-10-08');
        const upcoming = singleOf(ep, 'She Needs Help', '2027-07-30');
        const undated = singleOf(ep, 'Break Me', null);
        const context = { songs: [], singles: [undated, upcoming, out], today: TODAY };
        expect(GateEvaluator.evaluate(Gates.single(1), context)).toEqual({ kind: 'single', rank: 1, satisfied: true, single: out });
        expect(GateEvaluator.evaluate(Gates.single(2), context)).toEqual({ kind: 'single', rank: 2, satisfied: false, single: upcoming });
        expect(GateEvaluator.evaluate(Gates.single(3), context)).toEqual({ kind: 'single', rank: 3, satisfied: false, single: null });
    });

    it('X2 makes a gated step done when its gate is satisfied, unless it is skipped', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        const step = stepOf(plan, 'mix_approved');
        expect([step.effectiveStatus(true), step.effectiveStatus(false)]).toEqual(['done', 'todo']);
        const skipped = stepOf(withStep(plan, 'mix_approved', { status: 'skipped' }), 'mix_approved');
        expect([skipped.effectiveStatus(true), skipped.effectiveStatus(false)]).toEqual(['skipped', 'skipped']);
        const pitch = stepOf(withStep(plan, 'spotify_pitch', { status: 'in_progress' }), 'spotify_pitch');
        expect(pitch.effectiveStatus(null)).toBe('in_progress');
    });
});
