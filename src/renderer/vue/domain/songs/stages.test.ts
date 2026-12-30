import { describe, expect, it } from 'vitest';
import { fileLink, releaseRef, songDetail, stageView } from '../../testing/fixtures';
import { masterSummary, neededOf, songStatus, stageMeta, stageStatusAfterSkip, stageStatusAfterSpace, suggestedFinal } from './stages';

const TODAY = '2027-07-01';

describe('song stages', () => {
    it('turns a needed-by day into the release and the days late', () => {
        expect(neededOf(null, TODAY)).toBeNull();
        expect(neededOf({ stage: 'mixing', day: '2027-07-09', release: releaseRef(), overdue: false }, TODAY)).toEqual({
            day: '2027-07-09',
            release: 'Untitled EP',
            late: null,
        });
        expect(neededOf({ stage: 'mixing', day: '2027-06-28', release: releaseRef(), overdue: true }, TODAY)?.late).toBe(3);
    });

    it('describes each stage row by its state', () => {
        expect(stageMeta(stageView({ status: 'done', completedAt: '2027-02-03T10:00:00.000Z' }), null, TODAY)).toEqual({
            kind: 'done',
            day: '2027-02-03',
        });
        expect(stageMeta(stageView({ status: 'skipped' }), null, TODAY)).toEqual({ kind: 'skipped' });
        expect(stageMeta(stageView({ id: 'now', status: 'in_progress' }), 'now', TODAY)).toEqual({ kind: 'now', needed: null });
        expect(stageMeta(stageView({ key: 'lyrics', locked: 'lyrics_before_melody' }), null, TODAY)).toEqual({
            kind: 'locked',
            lock: 'lyrics_before_melody',
        });
        const neededBy = { stage: 'mastering' as const, day: '2027-07-23', release: releaseRef(), overdue: false };
        expect(stageMeta(stageView({ key: 'mastering', neededBy }), null, TODAY)).toEqual({
            kind: 'needed',
            needed: { day: '2027-07-23', release: 'Untitled EP', late: null },
        });
        expect(stageMeta(stageView({ key: 'editing' }), null, TODAY)).toEqual({ kind: 'none' });
    });

    it('summarises the masters on the Mastering row, suggesting the highest version', () => {
        const two = fileLink({ id: 'two', version: 2 });
        const three = fileLink({ id: 'three', version: 3 });
        const unnumbered = fileLink({ id: 'plain', version: null });
        expect(masterSummary([], null)).toEqual({ kind: 'none' });
        expect(masterSummary([three, two, unnumbered], null)).toEqual({ kind: 'noFinal', count: 3, suggested: three });
        expect(masterSummary([unnumbered], null)).toEqual({ kind: 'noFinal', count: 1, suggested: null });
        expect(masterSummary([three, two], 'two')).toEqual({ kind: 'final', master: two });
        const missing = fileLink({ id: 'gone', version: 2, missing: true });
        expect(masterSummary([missing], 'gone')).toEqual({ kind: 'finalMissing', master: missing });
        expect(suggestedFinal([two, three])).toBe(three);
    });

    it('writes the song status from its current stage, or says it is finished or shelved', () => {
        const song = songDetail({
            progress: 88,
            currentStage: { id: 'mix', key: 'mixing', title: null, status: 'in_progress', position: 11 },
            stageCount: 13,
            neededBy: { stage: 'mixing', day: '2027-06-28', release: releaseRef(), overdue: true },
        });
        expect(songStatus(song)).toEqual({
            kind: 'stage',
            key: 'mixing',
            title: null,
            position: 12,
            total: 13,
            progress: 88,
            needed: { day: '2027-06-28', release: 'Untitled EP', late: 3 },
        });
        const master = fileLink({ id: 'final', version: 2 });
        expect(songStatus(songDetail({ state: 'finished', masters: [master], finalMasterId: 'final' }))).toEqual({
            kind: 'finished',
            version: 2,
        });
        expect(songStatus(songDetail({ state: 'finished' }))).toEqual({ kind: 'finished', version: null });
        expect(songStatus(songDetail({ state: 'shelved' }))).toEqual({ kind: 'shelved' });
        expect(songStatus(songDetail({ state: 'idea', currentStage: null }))).toEqual({ kind: 'empty' });
    });

    it('toggles done with Space and skipped with s', () => {
        expect(stageStatusAfterSpace({ status: 'todo' })).toBe('done');
        expect(stageStatusAfterSpace({ status: 'in_progress' })).toBe('done');
        expect(stageStatusAfterSpace({ status: 'done' })).toBe('todo');
        expect(stageStatusAfterSkip({ status: 'todo' })).toBe('skipped');
        expect(stageStatusAfterSkip({ status: 'skipped' })).toBe('todo');
        expect(stageStatusAfterSkip({ status: 'done' })).toBe('todo');
    });
});
