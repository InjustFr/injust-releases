import { describe, expect, it } from 'vitest';
import { NotFound } from '../../../../src/main/Domain/Shared/Exception/NotFound';
import { newId, type Id } from '../../../../src/main/Domain/Shared/Id';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { EmptyStageTitle } from '../../../../src/main/Domain/Studio/Exception/EmptyStageTitle';
import { LyricsBeforeVocalMelody } from '../../../../src/main/Domain/Studio/Exception/LyricsBeforeVocalMelody';
import { LyricsDoneBeforeVocalMelody } from '../../../../src/main/Domain/Studio/Exception/LyricsDoneBeforeVocalMelody';
import { StageOrderMismatch } from '../../../../src/main/Domain/Studio/Exception/StageOrderMismatch';
import { Song } from '../../../../src/main/Domain/Studio/Song';
import { STAGE_KEYS } from '../../../../src/main/Domain/Studio/StageKey';
import { LATER, NOW, idOfStage, newSong, setStage, stageOf, statuses } from '../../../support/SongFixtures';

const ids = (song: Song): Id<'Stage'>[] => song.stages().map((stage) => stage.id());

describe('Stages', () => {
    describe('G1 statuses', () => {
        it('records startedAt when leaving to do for the first time', () => {
            const song = newSong();
            setStage(song, 'ideation', 'in_progress', NOW);
            setStage(song, 'ideation', 'todo', LATER);
            setStage(song, 'ideation', 'in_progress', LATER);
            expect(stageOf(song, 'ideation').startedAt()).toEqual(NOW);
            setStage(song, 'composition', 'done', LATER);
            expect(stageOf(song, 'composition').startedAt()).toEqual(LATER);
            setStage(song, 'arrangement', 'skipped', LATER);
            expect(stageOf(song, 'arrangement').startedAt()).toBeNull();
        });

        it('records completedAt on done or skipped and clears it on reopen', () => {
            const song = newSong();
            setStage(song, 'ideation', 'done', NOW);
            expect(stageOf(song, 'ideation').completedAt()).toEqual(NOW);
            setStage(song, 'ideation', 'in_progress', LATER);
            expect(stageOf(song, 'ideation').completedAt()).toBeNull();
            setStage(song, 'ideation', 'skipped', LATER);
            expect(stageOf(song, 'ideation').completedAt()).toEqual(LATER);
            setStage(song, 'ideation', 'todo', LATER);
            expect(stageOf(song, 'ideation').completedAt()).toBeNull();
        });

        it('allows any change between the four statuses and touches the song', () => {
            const song = newSong();
            for (const from of Object.values(WorkStatus)) {
                for (const to of Object.values(WorkStatus)) {
                    setStage(song, 'mixing', from);
                    setStage(song, 'mixing', to, LATER);
                    expect(stageOf(song, 'mixing').status()).toBe(to);
                    expect(song.updatedAt()).toEqual(from === to ? NOW : LATER);
                }
            }
        });

        it('changes nothing when the status is already set', () => {
            const song = newSong();
            setStage(song, 'mixing', 'todo', LATER);
            expect(song.updatedAt()).toEqual(NOW);
        });

        it('refuses a stage of another song', () => {
            const song = newSong();
            expect(() => {
                song.setStageStatus(newId<'Stage'>(), 'done', NOW);
            }).toThrow(NotFound);
        });
    });

    describe('G2 order', () => {
        it('reorders the stages when every stage is listed once', () => {
            const song = newSong();
            const reversed = ids(song).reverse();
            song.reorderStages(reversed, LATER);
            expect(ids(song)).toEqual(reversed);
            expect(song.stages().map((stage) => stage.position())).toEqual([...Array(13).keys()]);
            expect(song.updatedAt()).toEqual(LATER);
        });

        it('refuses a missing, unknown or duplicated stage', () => {
            const song = newSong();
            const [first, second, ...rest] = ids(song);
            const before = ids(song);
            const attempts: Id<'Stage'>[][] = [
                [first, second, ...rest].slice(1) as Id<'Stage'>[],
                [newId<'Stage'>(), second, ...rest] as Id<'Stage'>[],
                [first, first, ...rest] as Id<'Stage'>[],
                [first, second, ...rest, first] as Id<'Stage'>[],
            ];
            for (const attempt of attempts) {
                expect(() => {
                    song.reorderStages(attempt, LATER);
                }).toThrow(StageOrderMismatch);
            }
            expect(ids(song)).toEqual(before);
        });

        it('refuses [a, a, b] for {a, b, c}', () => {
            const song = Song.restore({ ...newSong().toState(), stages: newSong().toState().stages.slice(0, 3) });
            const [a, b] = ids(song) as [Id<'Stage'>, Id<'Stage'>, Id<'Stage'>];
            expect(() => {
                song.reorderStages([a, a, b], LATER);
            }).toThrow(StageOrderMismatch);
        });
    });

    describe('G3 lyrics gate', () => {
        it('refuses to start the lyrics while the vocal melody is to do', () => {
            const song = newSong();
            expect(() => {
                setStage(song, 'lyrics', 'in_progress');
            }).toThrow(LyricsBeforeVocalMelody);
            expect(() => {
                setStage(song, 'lyrics', 'done');
            }).toThrow(LyricsBeforeVocalMelody);
            expect(stageOf(song, 'lyrics').status()).toBe('todo');
        });

        it('allows starting the lyrics while the vocal melody is in progress', () => {
            const song = newSong();
            setStage(song, 'vocal_melody', 'in_progress');
            setStage(song, 'lyrics', 'in_progress');
            expect(stageOf(song, 'lyrics').status()).toBe('in_progress');
        });

        it('refuses to finish the lyrics while the vocal melody is open', () => {
            const song = newSong();
            setStage(song, 'vocal_melody', 'in_progress');
            setStage(song, 'lyrics', 'in_progress');
            expect(() => {
                setStage(song, 'lyrics', 'done');
            }).toThrow(LyricsDoneBeforeVocalMelody);
            expect(stageOf(song, 'lyrics').status()).toBe('in_progress');
        });

        it('allows finishing the lyrics once the vocal melody is done or skipped', () => {
            for (const melody of ['done', 'skipped'] as const) {
                const song = newSong();
                setStage(song, 'vocal_melody', melody);
                setStage(song, 'lyrics', 'done');
                expect(stageOf(song, 'lyrics').status()).toBe('done');
            }
        });

        it('has no gate when the song has no vocal melody stage', () => {
            const song = newSong();
            song.removeStage(idOfStage(song, 'vocal_melody'), NOW);
            setStage(song, 'lyrics', 'done');
            expect(stageOf(song, 'lyrics').status()).toBe('done');
        });

        it('always allows skipping the lyrics or moving them back to to do', () => {
            const song = newSong();
            setStage(song, 'lyrics', 'skipped');
            setStage(song, 'lyrics', 'todo');
            expect(stageOf(song, 'lyrics').status()).toBe('todo');
        });

        it('keeps the lyrics when the vocal melody is reopened', () => {
            const song = newSong();
            setStage(song, 'vocal_melody', 'done');
            setStage(song, 'lyrics', 'done');
            setStage(song, 'vocal_melody', 'todo');
            expect(stageOf(song, 'lyrics').status()).toBe('done');
        });

        it('does not gate a custom stage named Lyrics', () => {
            const song = newSong();
            song.addStage(newId<'Stage'>(), 'Lyrics', null, NOW);
            const custom = song.stages().at(-1);
            song.setStageStatus(custom?.id() ?? newId<'Stage'>(), 'done', NOW);
            expect(custom?.key()).toBeNull();
            expect(song.stages().at(-1)?.status()).toBe('done');
        });

        it('shows the lock that applies to open lyrics', () => {
            const song = newSong();
            expect(song.lockOf(stageOf(song, 'lyrics'))).toBe('lyrics_before_melody');
            expect(song.lockOf(stageOf(song, 'vocal_melody'))).toBeNull();
            setStage(song, 'vocal_melody', 'in_progress');
            expect(song.lockOf(stageOf(song, 'lyrics'))).toBe('lyrics_done_before_melody');
            setStage(song, 'lyrics', 'in_progress');
            expect(song.lockOf(stageOf(song, 'lyrics'))).toBe('lyrics_done_before_melody');
            setStage(song, 'vocal_melody', 'done');
            expect(song.lockOf(stageOf(song, 'lyrics'))).toBeNull();
            setStage(song, 'lyrics', 'done');
            setStage(song, 'vocal_melody', 'todo');
            expect(song.lockOf(stageOf(song, 'lyrics'))).toBeNull();
        });
    });

    describe('G5 current stage', () => {
        it('is the first stage in progress, otherwise the first to do, and none when finished', () => {
            const song = newSong();
            expect(song.currentStage()?.key()).toBe('ideation');
            setStage(song, 'ideation', 'done');
            setStage(song, 'composition', 'skipped');
            expect(song.currentStage()?.key()).toBe('arrangement');
            setStage(song, 'mixing', 'in_progress');
            setStage(song, 'guitar_tracking', 'in_progress');
            expect(song.currentStage()?.key()).toBe('guitar_tracking');
            song.completeAllStages(NOW);
            expect(song.currentStage()).toBeNull();
        });
    });

    describe('G6 adding, renaming and removing', () => {
        it('adds a custom stage at a position, or at the end', () => {
            const song = newSong();
            const reamp = newId<'Stage'>();
            song.addStage(reamp, '  Re-amp  ', 7, LATER);
            expect(song.stages()[7]?.id()).toBe(reamp);
            expect(song.stages()[7]?.title()).toBe('Re-amp');
            expect(song.stages()[7]?.key()).toBeNull();
            expect(song.stages()[7]?.status()).toBe('todo');
            expect(song.stages()[8]?.key()).toBe('drums_programming');
            const video = newId<'Stage'>();
            song.addStage(video, 'Video', null, LATER);
            song.addStage(newId<'Stage'>(), 'Far away', 99, LATER);
            expect(song.stages().at(-2)?.id()).toBe(video);
            expect(song.stages().at(-1)?.title()).toBe('Far away');
            expect(song.stages().map((stage) => stage.position())).toEqual([...Array(16).keys()]);
            expect(song.updatedAt()).toEqual(LATER);
        });

        it('needs a title of 1 to 60 characters for a custom stage', () => {
            const song = newSong();
            expect(() => {
                song.addStage(newId<'Stage'>(), '   ', null, NOW);
            }).toThrow(EmptyStageTitle);
            song.addStage(newId<'Stage'>(), 'x'.repeat(70), null, NOW);
            expect(song.stages().at(-1)?.title()).toHaveLength(60);
            const custom = song.stages().at(-1)?.id() ?? newId<'Stage'>();
            expect(() => {
                song.renameStage(custom, '', NOW);
            }).toThrow(EmptyStageTitle);
            expect(() => {
                song.renameStage(custom, null, NOW);
            }).toThrow(EmptyStageTitle);
        });

        it('renames a stage and restores a template name when the title is empty', () => {
            const song = newSong();
            const mixing = idOfStage(song, 'mixing');
            song.renameStage(mixing, ' Mix with Louis ', LATER);
            expect(stageOf(song, 'mixing').title()).toBe('Mix with Louis');
            song.renameStage(mixing, '  ', LATER);
            expect(stageOf(song, 'mixing').title()).toBeNull();
            song.renameStage(mixing, 'Mix', LATER);
            song.renameStage(mixing, null, LATER);
            expect(stageOf(song, 'mixing').title()).toBeNull();
            expect(stageOf(song, 'mixing').key()).toBe('mixing');
        });

        it('describes a stage with up to 2000 characters', () => {
            const song = newSong();
            const mixing = idOfStage(song, 'mixing');
            song.describeStage(mixing, '  Vocals a bit louder. ', LATER);
            expect(stageOf(song, 'mixing').notes()).toBe('Vocals a bit louder.');
            song.describeStage(mixing, 'x'.repeat(2100), LATER);
            expect(stageOf(song, 'mixing').notes()).toHaveLength(2000);
            song.describeStage(mixing, null, LATER);
            expect(stageOf(song, 'mixing').notes()).toBeNull();
        });

        it('removes a stage and keeps the others in order', () => {
            const song = newSong();
            song.removeStage(idOfStage(song, 'arrangement'), LATER);
            expect(song.stages().map((stage) => stage.key())).toEqual(STAGE_KEYS.filter((key) => key !== 'arrangement'));
            expect(song.stages().map((stage) => stage.position())).toEqual([...Array(12).keys()]);
            expect(() => {
                song.removeStage(newId<'Stage'>(), LATER);
            }).toThrow(NotFound);
        });
    });

    describe('G7 complete stages', () => {
        it('marks every open stage done and leaves skipped stages skipped', () => {
            const song = newSong();
            setStage(song, 'composition', 'skipped');
            song.completeAllStages(LATER);
            expect(Object.values(statuses(song)).filter((status) => status === 'done')).toHaveLength(12);
            expect(stageOf(song, 'composition').status()).toBe('skipped');
            expect(stageOf(song, 'lyrics').completedAt()).toEqual(LATER);
        });

        it('completes the vocal melody first when Lyrics was dragged above it', () => {
            const song = newSong();
            const lyrics = idOfStage(song, 'lyrics');
            song.reorderStages([lyrics, ...ids(song).filter((stageId) => stageId !== lyrics)], NOW);
            expect(song.stages()[0]?.key()).toBe('lyrics');
            song.completeAllStages(LATER);
            expect(song.stages().every((stage) => stage.status() === 'done')).toBe(true);
        });
    });
});
