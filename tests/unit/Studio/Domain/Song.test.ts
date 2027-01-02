import { describe, expect, it } from 'vitest';
import type { FileKind } from '../../../../src/main/Library/Domain/FileKind';
import type { LinkTarget } from '../../../../src/main/Library/Domain/LinkTarget';
import { newId } from '../../../../src/main/Shared/Domain/Id';
import { DefaultStageTemplate } from '../../../../src/main/Studio/Domain/DefaultStageTemplate';
import { EmptySongTitle } from '../../../../src/main/Studio/Domain/Exception/EmptySongTitle';
import { FinalMasterNotOfSong } from '../../../../src/main/Studio/Domain/Exception/FinalMasterNotOfSong';
import { Isrc } from '../../../../src/main/Studio/Domain/Isrc';
import type { MasterCandidate } from '../../../../src/main/Studio/Domain/MasterCandidate';
import { MusicalKey } from '../../../../src/main/Studio/Domain/MusicalKey';
import { Song } from '../../../../src/main/Studio/Domain/Song';
import { SongTraits } from '../../../../src/main/Studio/Domain/SongTraits';
import { STAGE_KEYS } from '../../../../src/main/Studio/Domain/StageKey';
import { LATER, NOW, newSong } from '../../../support/SongFixtures';

const link = (kind: FileKind, target: LinkTarget): MasterCandidate => {
    const id = newId<'FileLink'>();
    return { id: () => id, kind: () => kind, target: () => target };
};

describe('Song', () => {
    it('S1 has a normalized title of 1 to 120 characters, not unique', () => {
        const song = newSong('  She   Needs\tHelp  ');
        expect(song.title()).toBe('She Needs Help');
        expect(newSong('She Needs Help').title()).toBe(song.title());
        expect(newSong('x'.repeat(130)).title()).toHaveLength(120);
        expect(() => newSong('   ')).toThrow(EmptySongTitle);
        song.rename('Break Me', LATER);
        expect(song.title()).toBe('Break Me');
        expect(song.updatedAt()).toEqual(LATER);
        expect(() => {
            song.rename(' \n ', LATER);
        }).toThrow(EmptySongTitle);
        expect(song.title()).toBe('Break Me');
    });

    it('S3 starts with the 13 default stages in order, all to do', () => {
        const song = newSong();
        expect(song.stages().map((stage) => stage.key())).toEqual([...STAGE_KEYS]);
        expect(song.stages().map((stage) => stage.position())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
        expect(song.stages().every((stage) => stage.status() === 'todo' && stage.title() === null && stage.startedAt() === null)).toBe(
            true,
        );
        const number = (key: string): number => song.stages().findIndex((stage) => stage.key() === key) + 1;
        expect([number('guitar_tracking'), number('drums_programming'), number('bass_tracking')]).toEqual([7, 8, 9]);
        expect(song.createdAt()).toEqual(NOW);
        expect(song.updatedAt()).toEqual(NOW);
        expect(song.isShelved()).toBe(false);
        expect(song.traits()).toEqual(SongTraits.none());
    });

    it('S3 starts an imported song with Ideation in progress', () => {
        const song = Song.create(newId<'Song'>(), 'Dark Anger', DefaultStageTemplate, NOW, 'in_progress');
        const [ideation, ...rest] = song.stages();
        expect(ideation?.key()).toBe('ideation');
        expect(ideation?.status()).toBe('in_progress');
        expect(ideation?.startedAt()).toEqual(NOW);
        expect(rest.every((stage) => stage.status() === 'todo')).toBe(true);
    });

    it('S3 gives every stage its own id', () => {
        const ids = [...newSong().stages(), ...newSong().stages()].map((stage) => stage.id());
        expect(new Set(ids).size).toBe(26);
    });

    it('S2 records its traits, ISRC and notes', () => {
        const song = newSong();
        song.characterize(SongTraits.of({ bpm: 142, key: MusicalKey.of('D:minor'), tuning: 'Drop C', durationSeconds: 252 }), LATER);
        song.assignIsrc(Isrc.of('FRX202612345'), LATER);
        song.describe('  The chorus sits too low.  ', LATER);
        expect(song.traits().bpm).toBe(142);
        expect(song.traits().key?.toString()).toBe('D:minor');
        expect(song.isrc()?.toString()).toBe('FRX202612345');
        expect(song.notes()).toBe('The chorus sits too low.');
        song.describe('   ', LATER);
        song.assignIsrc(null, LATER);
        expect(song.notes()).toBeNull();
        expect(song.isrc()).toBeNull();
        song.describe('x'.repeat(6000), LATER);
        expect(song.notes()).toHaveLength(5000);
    });

    it('S5 shelves and unshelves once', () => {
        const song = newSong();
        song.shelve(NOW);
        song.shelve(LATER);
        expect(song.shelvedAt()).toEqual(NOW);
        expect(song.isShelved()).toBe(true);
        song.unshelve(LATER);
        expect(song.shelvedAt()).toBeNull();
        expect(song.updatedAt()).toEqual(LATER);
        song.unshelve(NOW);
        expect(song.updatedAt()).toEqual(LATER);
    });

    it('S7 chooses a master linked to the song as its final master', () => {
        const song = newSong();
        const master = link('master', { type: 'song', id: song.id() });
        song.chooseFinalMaster(master, LATER);
        expect(song.finalMasterLinkId()).toBe(master.id());
        song.chooseFinalMaster(null, LATER);
        expect(song.finalMasterLinkId()).toBeNull();
    });

    it('S7 refuses a non-master, a stage link and another song link as the final master', () => {
        const song = newSong();
        const mastering = song.stage('mastering')?.id() ?? '';
        const refused = [
            link('mix', { type: 'song', id: song.id() }),
            link('master', { type: 'stage', id: mastering }),
            link('master', { type: 'song', id: newId<'Song'>() }),
            link('master', { type: 'release', id: newId<'Release'>() }),
        ];
        for (const candidate of refused) {
            expect(() => {
                song.chooseFinalMaster(candidate, LATER);
            }).toThrow(FinalMasterNotOfSong);
        }
        expect(song.finalMasterLinkId()).toBeNull();
    });

    it('records a take and a closeness that stay apart from stages and progress', () => {
        const song = newSong();
        expect([song.take(), song.closeness()]).toEqual([null, null]);
        const stages = song.toState().stages;
        expect(song.judge('dislike', LATER)).toBe(true);
        expect(song.gauge('nearly_there', LATER)).toBe(true);
        expect(song.judge('dislike', LATER)).toBe(false);
        song.completeAllStages(LATER);
        song.shelve(LATER);
        expect([song.take(), song.closeness()]).toEqual(['dislike', 'nearly_there']);
        expect(stages.every((stage) => stage.status === 'todo')).toBe(true);
        song.gauge(null, LATER);
        expect([song.take(), song.closeness()]).toEqual(['dislike', null]);
    });

    it('restores its state, stages sorted by position, and hands out copies', () => {
        const song = newSong();
        const state = song.toState();
        const reversed = Song.restore({ ...state, stages: [...state.stages].reverse() });
        expect(reversed.toState()).toEqual(state);
        const copy = song.toState();
        copy.title = 'Changed';
        copy.stages.pop();
        expect(song.title()).toBe('She Needs Help');
        expect(song.stages()).toHaveLength(13);
    });
});
