import { describe, expect, it } from 'vitest';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { DefaultStageTemplate } from '../../../../src/main/Domain/Studio/DefaultStageTemplate';
import { Song } from '../../../../src/main/Domain/Studio/Song';
import { SongStates } from '../../../../src/main/Domain/Studio/SongState';
import { NOW, idOfStage, newSong, setStage } from '../../../support/SongFixtures';

describe('SongState', () => {
    it('S4 is an idea while only Ideation has started', () => {
        const song = newSong();
        expect(SongStates.of(song)).toBe('idea');
        setStage(song, 'ideation', 'done');
        setStage(song, 'composition', 'skipped');
        expect(SongStates.of(song)).toBe('idea');
        expect(SongStates.of(Song.create(newId<'Song'>(), 'Dark Anger', DefaultStageTemplate, NOW, 'in_progress'))).toBe('idea');
    });

    it('S4 is in progress once another stage is in progress or done', () => {
        const song = newSong();
        setStage(song, 'composition', 'in_progress');
        expect(SongStates.of(song)).toBe('in_progress');
        setStage(song, 'composition', 'todo');
        setStage(song, 'mixing', 'done');
        expect(SongStates.of(song)).toBe('in_progress');
    });

    it('S4 counts a custom stage as another stage', () => {
        const song = newSong();
        const demo = newId<'Stage'>();
        song.addStage(demo, 'Demo', 0, NOW);
        song.setStageStatus(demo, 'in_progress', NOW);
        expect(SongStates.of(song)).toBe('in_progress');
    });

    it('S4 is finished when every stage is done or skipped', () => {
        const song = newSong();
        setStage(song, 'arrangement', 'skipped');
        song.completeAllStages(NOW);
        expect(SongStates.of(song)).toBe('finished');
    });

    it('S4 needs at least one stage to be finished', () => {
        const song = newSong();
        for (const stage of song.stages()) {
            song.removeStage(stage.id(), NOW);
        }
        expect(song.stages()).toHaveLength(0);
        expect(SongStates.of(song)).toBe('idea');
    });

    it('S4 is shelved first, whatever the stages', () => {
        const song = newSong();
        song.completeAllStages(NOW);
        song.shelve(NOW);
        expect(SongStates.of(song)).toBe('shelved');
        song.unshelve(NOW);
        expect(SongStates.of(song)).toBe('finished');
        expect(idOfStage(song, 'mastering')).toBeTruthy();
    });
});
